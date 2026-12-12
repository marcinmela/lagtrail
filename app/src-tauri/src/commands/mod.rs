//! Tauri commands, one module per tab (docs/PLAN.md §4) plus shared ones.
//!
//! Adding a command: write it in the tab's module, add one line to `handler()` below and
//! one to `COMMANDS` in `build.rs`, then grant `allow-<command-name>` in
//! `capabilities/default.json`.

pub mod i18n;

pub mod comparisons;
pub mod connection;
pub mod diagnostics;
pub mod history;
pub mod monitors;
pub mod overview;
pub mod reports;
pub mod settings;
pub mod tools;
pub mod wifi;

/// All commands available to the UI.
pub fn handler() -> impl Fn(tauri::ipc::Invoke) -> bool + Send + Sync + 'static {
    tauri::generate_handler![i18n::i18n_catalog,]
}
