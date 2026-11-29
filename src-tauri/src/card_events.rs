use serde::Serialize;
use tauri::{AppHandle, Emitter};

// The IPC contract the frontend listens for (see src/lib/tauri.ts). Nothing
// calls these yet -- nfc_reader.rs still delivers scans via keystroke
// injection (see type_out in nfc_reader.rs). Wiring a real reader up to
// this is a separate, later step: pass the AppHandle into start_nfc_loop,
// then call emit_card_scan/emit_card_reject from handle_tag in place of
// type_out / the reject-branch hold_led call. Until then, simulate_card_scan
// below is the only thing that fires these, for testing without hardware.

pub const CARD_SCAN_EVENT: &str = "card-scan";
pub const CARD_REJECT_EVENT: &str = "card-reject";

#[derive(Clone, Serialize)]
pub struct CardScanPayload {
    pub id: String,
}

#[derive(Clone, Serialize)]
pub struct CardRejectPayload {
    pub reason: String,
}

pub fn emit_card_scan(app: &AppHandle, id: &str) {
    if let Err(e) = app.emit(CARD_SCAN_EVENT, CardScanPayload { id: id.to_string() }) {
        log::warn!("Failed to emit {CARD_SCAN_EVENT}: {e}");
    }
}

pub fn emit_card_reject(app: &AppHandle, reason: &str) {
    if let Err(e) = app.emit(CARD_REJECT_EVENT, CardRejectPayload { reason: reason.to_string() }) {
        log::warn!("Failed to emit {CARD_REJECT_EVENT}: {e}");
    }
}

/// Dev-only: lets the frontend trigger a fake scan/reject through invoke(),
/// since testing the real reader isn't possible without the hardware.
#[tauri::command]
pub fn simulate_card_scan(app: AppHandle, id: String) {
    emit_card_scan(&app, &id);
}

#[tauri::command]
pub fn simulate_card_reject(app: AppHandle, reason: String) {
    emit_card_reject(&app, &reason);
}
