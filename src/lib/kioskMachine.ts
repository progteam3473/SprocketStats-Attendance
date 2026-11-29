import { useCallback, useEffect, useRef, useState } from "react"
import { classifyEntry, confirmCode, lookupCode, submitAuth, submitCard } from "@/lib/checkin"
import { onCardReject, onCardScan } from "@/lib/tauri"

// The kiosk_auth cookie is httponly and invisible to JS, so this flag mirrors
// whether setup completed. A stale flag self-heals: the first entry gets a
// 401 and drops back to unauthorized (see the "deauthorized" branches below).
const AUTH_FLAG = "kiosk_authorized"
const TOAST_MS = 2500

export type CheckinFlow =
    | { step: "idle" }
    | { step: "verifying_card" }
    // Entered the instant the checksum passes -- never blocked on the name
    // lookup, since the real bottleneck is a human walking over, not the
    // network. `name` hydrates in place once lookupCode resolves.
    | { step: "member_pending", code: string, name: "loading" | string, admin: "waiting" | "confirming" }

export type KioskState =
    | { screen: "unauthorized", authorizing: boolean }
    | { screen: "authorized", flow: CheckinFlow }

// `key` is bumped on every toast, even if the message text repeats (e.g.
// the same guessed code rejected twice in a row) -- the UI keys its success
// animation off this so a rapid second tap always replays it, rather than
// silently updating in place because React sees "the same" element.
export type Toast = { kind: "success" | "error", message: string, key: number } | null

/**
 * The one global handler: every card tap and every completed typed entry
 * (member code, admin code, kiosk auth code) flows through submitEntry,
 * which figures out what it means purely from classifyEntry() + the
 * machine's current state -- not from which page/field it arrived through.
 * Two modes, matching the two top-level screens:
 *   - unauthorized: any entry is a kiosk-authorization attempt.
 *   - authorized, flow.idle: a card is an instant checkin; a code starts
 *     the member_pending flow.
 *   - authorized, flow.member_pending (admin: "waiting"): any entry is
 *     treated as the admin's countersign, not a new member starting over.
 * A card scan arrives the same way as a typed entry once IPC is wired up
 * on the Rust side (see card_events.rs) -- submitEntry doesn't know or
 * care which one produced the string it was given.
 */
export function useKioskMachine() {
    const [state, setState] = useState<KioskState>(() =>
        localStorage.getItem(AUTH_FLAG) === "1"
            ? { screen: "authorized", flow: { step: "idle" } }
            : { screen: "unauthorized", authorizing: false })
    const [toast, setToast] = useState<Toast>(null)
    const [exitGateOpen, setExitGateOpen] = useState(false)

    const toastSeq = useRef(0)
    const showToast = useCallback((t: { kind: "success" | "error", message: string }) => {
        setToast({ ...t, key: ++toastSeq.current })
    }, [])

    // submitEntry needs the *latest* state synchronously (it's an ordinary
    // callback, not a setState updater -- see below for why), so it reads
    // through this ref instead of closing over `state` directly. That keeps
    // its identity stable across renders instead of churning on every
    // transition, which matters because the IPC listener effect depends on it.
    const stateRef = useRef(state)
    useEffect(() => { stateRef.current = state }, [state])

    // Bumped on every new async attempt (and on cancel/deauthorize) so a
    // late-resolving result can tell whether it's been superseded and skip
    // applying itself. Deliberately a plain ref, not state: nothing should
    // ever render off this value.
    const generation = useRef(0)

    useEffect(() => {
        if (!toast) return
        const t = window.setTimeout(() => setToast(null), TOAST_MS)
        return () => window.clearTimeout(t)
    }, [toast])

    // NOTE: every setState call below that follows a network result passes
    // either a plain value or a side-effect-free updater. Side effects
    // (localStorage, kicking off a fetch) always happen as ordinary
    // statements in this callback's body, never inside a setState updater
    // -- React (StrictMode in particular) may invoke updaters more than
    // once, which would double-fire a request if one lived in there.
    const submitEntry = useCallback((raw: string) => {
        const entry = classifyEntry(raw)
        if (entry.kind === "invalid") {
            showToast({ kind: "error", message: "Not recognized" })
            return
        }
        const credential = entry.kind === "card" ? entry.id : entry.code
        const current = stateRef.current

        // --- AUTH MODE ---
        if (current.screen === "unauthorized") {
            if (current.authorizing) return // already mid-attempt, ignore
            const myGen = ++generation.current
            setState({ screen: "unauthorized", authorizing: true })
            void submitAuth(credential).then((result) => {
                if (generation.current !== myGen) return
                if (result.ok) {
                    localStorage.setItem(AUTH_FLAG, "1")
                    setState({ screen: "authorized", flow: { step: "idle" } })
                } else {
                    setState({ screen: "unauthorized", authorizing: false })
                    showToast({ kind: "error", message: result.message })
                }
            })
            return
        }

        // --- CHECKIN MODE ---
        const { flow } = current

        if (flow.step === "idle") {
            if (entry.kind === "card") {
                const myGen = ++generation.current
                setState({ screen: "authorized", flow: { step: "verifying_card" } })
                void submitCard(entry.id).then((result) => {
                    if (generation.current !== myGen) return
                    if (result.ok) {
                        setState({ screen: "authorized", flow: { step: "idle" } })
                        showToast({ kind: "success", message: `${result.name} checked ${result.status === "checked_in" ? "in" : "out"}` })
                    } else if (result.reason === "deauthorized") {
                        localStorage.removeItem(AUTH_FLAG)
                        setState({ screen: "unauthorized", authorizing: false })
                    } else {
                        setState({ screen: "authorized", flow: { step: "idle" } })
                        showToast({ kind: "error", message: result.message })
                    }
                })
                return
            }

            // entry.kind === "code" -- enter member_pending immediately,
            // don't wait on the lookup (see CheckinFlow doc comment above).
            const code = entry.code
            const myGen = ++generation.current
            setState({ screen: "authorized", flow: { step: "member_pending", code, name: "loading", admin: "waiting" } })
            void lookupCode(code).then((result) => {
                if (generation.current !== myGen) return
                if (result.ok) {
                    setState((cur) =>
                        cur.screen === "authorized" && cur.flow.step === "member_pending" && cur.flow.code === code
                            ? { screen: "authorized", flow: { ...cur.flow, name: result.name } }
                            : cur)
                } else if (result.reason === "deauthorized") {
                    localStorage.removeItem(AUTH_FLAG)
                    setState({ screen: "unauthorized", authorizing: false })
                } else {
                    // not_found (e.g. a guessed-but-unassigned code) -- this
                    // is an ordinary orthogonal error, not a persisted state:
                    // toast it and drop straight back to idle.
                    setState({ screen: "authorized", flow: { step: "idle" } })
                    showToast({ kind: "error", message: "Code not recognized" })
                }
            })
            return
        }

        if (flow.step === "member_pending" && flow.admin === "waiting") {
            // Any entry here -- card tap or typed code -- is the admin's
            // countersign, never a new member starting their own flow.
            const memberCode = flow.code
            const myGen = ++generation.current
            setState({ screen: "authorized", flow: { ...flow, admin: "confirming" } })
            void confirmCode(memberCode, credential).then((result) => {
                if (generation.current !== myGen) return
                if (result.ok) {
                    setState({ screen: "authorized", flow: { step: "idle" } })
                    showToast({ kind: "success", message: `${result.name} checked ${result.status === "checked_in" ? "in" : "out"}` })
                } else if (result.reason === "deauthorized") {
                    localStorage.removeItem(AUTH_FLAG)
                    setState({ screen: "unauthorized", authorizing: false })
                } else {
                    // Bad admin code: prompt to retry, remembering the
                    // member -- code/name stay untouched, only admin resets.
                    showToast({ kind: "error", message: result.message })
                    setState((cur) =>
                        cur.screen === "authorized" && cur.flow.step === "member_pending" && cur.flow.code === memberCode
                            ? { screen: "authorized", flow: { ...cur.flow, admin: "waiting" } }
                            : cur)
                }
            })
            return
        }

        // verifying_card, or admin already mid-confirm -- ignore new
        // entries until the in-flight one resolves.
    }, [])

    const cancel = useCallback(() => {
        generation.current++
        setState((prev) => prev.screen === "authorized" ? { screen: "authorized", flow: { step: "idle" } } : prev)
    }, [])

    const deauthorize = useCallback(() => {
        generation.current++
        localStorage.removeItem(AUTH_FLAG)
        setState({ screen: "unauthorized", authorizing: false })
    }, [])

    const openExitGate = useCallback(() => {
        // Scoped to unauthorized only, per design -- silently ignored
        // otherwise rather than trusting every caller to check first.
        if (stateRef.current.screen === "unauthorized") setExitGateOpen(true)
    }, [])

    const closeExitGate = useCallback(() => setExitGateOpen(false), [])

    // Card-scan IPC listener -- lives for the app's lifetime, feeds through
    // the exact same submitEntry path as a typed entry. Dormant until the
    // Rust side emits these for real (see src-tauri/src/card_events.rs);
    // simulateCardScan/simulateCardReject in tauri.ts exercise this without
    // hardware in the meantime.
    useEffect(() => {
        const unlistenScan = onCardScan((id) => submitEntry(id))
        const unlistenReject = onCardReject((reason) => showToast({ kind: "error", message: reason }))
        return () => {
            void unlistenScan.then((f) => f())
            void unlistenReject.then((f) => f())
        }
    }, [submitEntry])

    return { state, toast, exitGateOpen, submitEntry, cancel, deauthorize, openExitGate, closeExitGate }
}
