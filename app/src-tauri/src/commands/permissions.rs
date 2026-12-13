//! Commands of the "Permission status" screen (Settings; DESIGN §6, ADR 005, ADR 015). Shared:
//! the Connection and Wi-Fi tabs may show the same states.

use tauri::{AppHandle, State};

use super::{CommandError, CommandResult};
use crate::permissions::{self, LocalNetworkStatus, PermissionsStatus, SettingsPane};
use crate::state::AppState;

/// The state of every permission. Sends nothing: Local Network is the last check's verdict.
#[tauri::command]
pub async fn permissions_status(
    app: AppHandle,
    state: State<'_, AppState>,
) -> CommandResult<PermissionsStatus> {
    Ok(state.permissions.status(&app).await)
}

/// Runs the Local Network check now (a few LAN packets, up to about 4 s; ADR 005, 010).
#[tauri::command]
pub async fn permissions_check_local_network(
    state: State<'_, AppState>,
) -> CommandResult<LocalNetworkStatus> {
    let permissions = state.permissions.clone();
    tauri::async_runtime::spawn_blocking(move || permissions.check_local_network())
        .await
        .map_err(|e| CommandError::with_detail("check-failed", e))
}

/// Shows the macOS Location prompt if the user has not decided yet.
#[tauri::command]
pub async fn permissions_request_location(app: AppHandle) -> CommandResult<()> {
    if permissions::request_location(&app).await {
        Ok(())
    } else {
        Err(CommandError::new("not-supported"))
    }
}

/// Opens a pane of the system settings, chosen from a fixed list.
#[tauri::command]
pub fn permissions_open_settings(pane: SettingsPane) -> CommandResult<()> {
    match permissions::open_settings(pane) {
        Ok(true) => Ok(()),
        Ok(false) => Err(CommandError::new("not-supported")),
        Err(e) => Err(CommandError::with_detail("open-failed", e)),
    }
}
