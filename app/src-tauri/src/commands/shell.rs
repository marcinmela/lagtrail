//! Commands of the application shell: the event stream, the language for Rust texts, storage
//! state.

use serde::Serialize;
use tauri::ipc::Channel;
use tauri::{AppHandle, State, Window};

use crate::db::StorageProblem;
use crate::events::AppEvent;
use crate::state::AppState;

/// Subscribes this window to the live event stream (ADR 015). A window that reloads
/// subscribes again and replaces its old channel.
#[tauri::command]
pub fn shell_subscribe(window: Window, state: State<'_, AppState>, on_event: Channel<AppEvent>) {
    state.bus.subscribe(
        window.label(),
        std::sync::Arc::new(move |event| on_event.send(event.clone()).is_ok()),
    );
}

/// The UI's language, so the tray menu speaks it too.
#[tauri::command]
pub fn shell_set_language(app: AppHandle, state: State<'_, AppState>, language: String) {
    if state.set_language(&language) {
        let _ = crate::tray::relabel(&app);
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShellInfo {
    pub version: &'static str,
    /// Why results are not being saved, if they are not.
    pub storage_problem: Option<StorageProblem>,
}

#[tauri::command]
pub fn shell_info(state: State<'_, AppState>) -> ShellInfo {
    ShellInfo {
        version: env!("CARGO_PKG_VERSION"),
        storage_problem: state.db.problem(),
    }
}
