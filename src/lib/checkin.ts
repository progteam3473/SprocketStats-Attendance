import { ApiError, lookupMember, verifyCheckinCode, verifyCode, verifyId, type VerifyIdResult } from "@/lib/api"

// --- classification ----------------------------------------------------
// A member identifies themselves one of two ways, and the two never
// collide in length: a scanned RFID card always reads back as a 21-digit
// id (see is_valid_id in src-tauri/src/nfc_reader.rs), while a memorized
// offline code is always 8 digits. So the buffer's length -- once it's
// checksum-validated -- is a reliable, purely client-side signal for which
// path to take. No timing/heuristics needed (see prior discussion: a
// keystroke from the reader and a keystroke from a human are otherwise
// indistinguishable).

export const CARD_ID_LENGTH = 21
export const OFFLINE_CODE_LENGTH = 8

// Inputs are plain text fields, not type="number" -- number inputs bring
// their own problems here (scroll-wheel increments the value, "e"/"+"/"-"
// are accepted, spinner arrows steal touch targets on a kiosk screen). So
// non-digit characters are stripped by hand on every change instead.
export function digitsOnly(value: string): string {
    return value.replace(/\D/g, "")
}

// Damm check-digit table -- mirrors damm_check() in the backend exactly
// (is_valid_offline_code / damm_check SQL functions, see conversation).
// Running the same algorithm here lets a mistyped code get rejected
// instantly, with zero round trip, before ever calling the backend.
const DAMM_TABLE: readonly (readonly number[])[] = [
    [0, 3, 1, 7, 5, 9, 8, 6, 4, 2],
    [7, 0, 9, 2, 1, 5, 4, 8, 6, 3],
    [4, 2, 0, 6, 8, 7, 1, 3, 5, 9],
    [1, 7, 5, 0, 9, 8, 3, 4, 2, 6],
    [6, 1, 2, 3, 0, 4, 5, 9, 7, 8],
    [3, 6, 7, 4, 2, 0, 9, 5, 8, 1],
    [5, 8, 6, 9, 7, 2, 0, 1, 3, 4],
    [8, 9, 4, 5, 3, 6, 2, 0, 1, 7],
    [9, 4, 3, 8, 6, 1, 7, 2, 0, 5],
    [2, 5, 8, 1, 4, 3, 6, 7, 9, 0],
]

function dammCheck(digits: string): number {
    let interim = 0
    for (const ch of digits) interim = DAMM_TABLE[interim][Number(ch)]
    return interim
}

function rotations(id: string): [string, string, string, string] {
    return [id, id.slice(1) + id[0], id.slice(2) + id.slice(0, 2), id.slice(3) + id.slice(0, 3)]
}

/**
 * Mirrors is_valid_offline_code() in the backend exactly: the first 4
 * digits are the member id, the last 4 are Damm check digits -- one per
 * rotation of the id -- which also catches adjacent-digit transpositions,
 * not just single-digit typos.
 */
export function isValidOfflineCode(code: string): boolean {
    if (!/^[0-9]{8}$/.test(code)) return false
    const id = code.slice(0, 4)
    const checks = [...code.slice(4)].map(Number)
    return rotations(id).every((r, i) => dammCheck(r) === checks[i])
}

export type EntryClassification =
    | { kind: "card", id: string }
    | { kind: "code", code: string }
    | { kind: "invalid" }

/**
 * Classifies a fully-typed/scanned digit buffer without touching the
 * network: 21 digits is a scanned RFID id, 8 digits that pass the Damm
 * checksum is a member's offline code, anything else -- wrong length,
 * non-digit characters, a failed checksum -- is rejected outright. Safe to
 * call on every keystroke to detect "the buffer just became a complete,
 * valid entry" for auto-submit.
 */
export function classifyEntry(raw: string): EntryClassification {
    const digits = raw.trim()
    if (!/^[0-9]+$/.test(digits)) return { kind: "invalid" }
    if (digits.length === CARD_ID_LENGTH) return { kind: "card", id: digits }
    if (digits.length === OFFLINE_CODE_LENGTH) {
        return isValidOfflineCode(digits) ? { kind: "code", code: digits } : { kind: "invalid" }
    }
    return { kind: "invalid" }
}

// --- backend calls -------------------------------------------------------
// Every call below normalizes into a plain discriminated result instead of
// a thrown ApiError, so pages never need to know 401-handling nuances
// per-endpoint -- that knowledge lives here, once.

export type EntryOutcome =
    | { ok: true, name: string, status: VerifyIdResult["status"] }
    | { ok: false, reason: "deauthorized" }
    | { ok: false, reason: "error", message: string }

export type LookupOutcome =
    | { ok: true, name: string }
    | { ok: false, reason: "deauthorized" }
    | { ok: false, reason: "not_found" }

export type AuthOutcome =
    | { ok: true }
    | { ok: false, message: string }

/**
 * Auth mode: unlocking the kiosk itself. Same classified entry (card id or
 * offline code) either way -- verify_code is assumed to accept both
 * formats, since kiosk auth doesn't distinguish "how" beyond what the
 * backend decides. No deauthorized case here (there's nothing to be
 * deauthorized FROM yet).
 */
export async function submitAuth(credential: string): Promise<AuthOutcome> {
    try {
        // verify_code resolves `false` (not a thrown error) for a bad
        // credential -- the original SetupPage never checked this and
        // authorized unconditionally on any non-throwing response.
        const valid = await verifyCode(credential)
        return valid ? { ok: true } : { ok: false, message: "Invalid code" }
    } catch (err) {
        return { ok: false, message: err instanceof Error ? err.message : "Authorization failed" }
    }
}

/** Scanned-card path: instant, no admin approval. */
export async function submitCard(id: string): Promise<EntryOutcome> {
    try {
        const { name, status } = await verifyId(id)
        return { ok: true, name, status }
    } catch (err) {
        if (err instanceof ApiError && err.status === 401) return { ok: false, reason: "deauthorized" }
        return { ok: false, reason: "error", message: err instanceof Error ? err.message : "Scan failed" }
    }
}

/** First step of the typed-code path: resolve a code to a member's name. */
export async function lookupCode(code: string): Promise<LookupOutcome> {
    try {
        const { name } = await lookupMember(code)
        return { ok: true, name }
    } catch (err) {
        if (err instanceof ApiError && err.status === 401) return { ok: false, reason: "deauthorized" }
        return { ok: false, reason: "not_found" }
    }
}

/** Second step of the typed-code path: an admin countersigns (code or card, same classifier applies to their input too). */
export async function confirmCode(memberCode: string, adminCode: string): Promise<EntryOutcome> {
    try {
        const { name, status } = await verifyCheckinCode(memberCode, adminCode)
        return { ok: true, name, status }
    } catch (err) {
        // verify_checkin_code answers 401 both for an expired kiosk session
        // and for a bad admin code -- only the former should kick back to
        // setup, so that distinction is centralized here rather than left
        // for every caller to remember.
        if (err instanceof ApiError && err.status === 401 && err.message !== "Invalid admin code") {
            return { ok: false, reason: "deauthorized" }
        }
        return { ok: false, reason: "error", message: err instanceof Error ? err.message : "Check-in failed" }
    }
}
