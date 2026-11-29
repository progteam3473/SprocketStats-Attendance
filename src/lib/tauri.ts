import { invoke, isTauri } from "@tauri-apps/api/core"
import { listen, type UnlistenFn } from "@tauri-apps/api/event"

// isTauri() is false when this page is opened in a plain browser (e.g.
// `npm run dev` without going through `npm run tauri dev`/the built app).
// listen()/invoke() throw in that environment since the runtime bridge
// they depend on (window.__TAURI_INTERNALS__) isn't injected -- guarding
// here means the frontend can still be developed/tested in a normal
// browser without every Tauri-backed call crashing the app.

const noopUnlisten: UnlistenFn = () => {}

// Backed by the `quit_app` command in src-tauri/src/lib.rs. The window
// otherwise blocks every OS-level close (Alt+F4, the close button doesn't
// even exist) -- this is the one deliberate way out.
export const exitApp = () => (isTauri() ? invoke("quit_app") : Promise.resolve())

// IPC contract for card reads, matching src-tauri/src/card_events.rs.
// Nothing on the Rust side emits these for real yet -- nfc_reader.rs still
// delivers scans via keystroke injection -- so these listeners currently
// only fire from simulateCardScan/simulateCardReject below (dev-only, no
// reader hardware needed to test the frontend flow).

/** Subscribe to a real (or simulated) card read. Returns the unlisten fn. */
export const onCardScan = (handler: (id: string) => void) =>
    isTauri()
        ? listen<{ id: string }>("card-scan", (e) => handler(e.payload.id))
        : Promise.resolve(noopUnlisten)

/** Subscribe to a rejected tap (bad/unreadable NDEF). Returns the unlisten fn. */
export const onCardReject = (handler: (reason: string) => void) =>
    isTauri()
        ? listen<{ reason: string }>("card-reject", (e) => handler(e.payload.reason))
        : Promise.resolve(noopUnlisten)

// Dev-only: fires the same events a real reader would, via the
// simulate_card_scan/simulate_card_reject commands in card_events.rs. Only
// meaningful inside the actual Tauri app -- no-ops in a plain browser.
export const simulateCardScan = (id: string) =>
    isTauri() ? invoke("simulate_card_scan", { id }) : Promise.resolve()
export const simulateCardReject = (reason: string) =>
    isTauri() ? invoke("simulate_card_reject", { reason }) : Promise.resolve()
