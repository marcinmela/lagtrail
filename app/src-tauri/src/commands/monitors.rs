//! Commands of the Monitors tab (`app/ui/src/tabs/monitors/`; S15, ADR 019). The service lives
//! in `crate::monitors`; S16 builds the tab on these commands.
//!
//! Every command runs its SQLite work off Tauri's main thread (`spawn_blocking`).

use std::sync::Arc;

use mynetdiag_store::MonitorId;
use tauri::{Manager, State};

use super::{CommandError, CommandResult};
use crate::monitors::{GapView, MonitorInput, MonitorView, Monitors, MonitorsStatus, SOAK_FLAG};
use crate::state::AppState;

/// Starts monitoring (`commands::setup`).
pub fn setup(app: &mut tauri::App) {
    let state = app.state::<AppState>();
    // The S04 spikes run several instances on one database; they measure no monitors.
    let monitors = if std::env::args().any(|a| a.starts_with("--spike")) {
        Monitors::detached(state.db.clone()).0
    } else {
        let soak = std::env::args().any(|a| a == SOAK_FLAG);
        Monitors::start(state.db.clone(), &state.engine, soak)
    };
    app.manage(Arc::new(monitors));
}

type Service<'a> = State<'a, Arc<Monitors>>;

async fn blocking<T: Send + 'static>(
    service: &Arc<Monitors>,
    f: impl FnOnce(&Monitors) -> CommandResult<T> + Send + 'static,
) -> CommandResult<T> {
    let service = service.clone();
    tauri::async_runtime::spawn_blocking(move || f(&service))
        .await
        .map_err(|e| CommandError::with_detail("storage-failed", e))?
}

/// Every monitor, with its newest sample.
#[tauri::command]
pub async fn monitors_list(service: Service<'_>) -> CommandResult<Vec<MonitorView>> {
    blocking(&service, |m| m.list()).await
}

/// Stores a new monitor and starts it if enabled. Fails with `monitor-invalid` (the detail
/// names the field) or `monitor-over-budget`.
#[tauri::command]
pub async fn monitors_create(
    service: Service<'_>,
    monitor: MonitorInput,
) -> CommandResult<MonitorView> {
    blocking(&service, move |m| m.create(&monitor)).await
}

/// Replaces a monitor's settings.
#[tauri::command]
pub async fn monitors_update(
    service: Service<'_>,
    id: MonitorId,
    monitor: MonitorInput,
) -> CommandResult<MonitorView> {
    blocking(&service, move |m| m.update(id, &monitor)).await
}

/// Turns a monitor on or off.
#[tauri::command]
pub async fn monitors_set_enabled(
    service: Service<'_>,
    id: MonitorId,
    enabled: bool,
) -> CommandResult<MonitorView> {
    blocking(&service, move |m| m.set_enabled(id, enabled)).await
}

/// Deletes a monitor with its samples. `false` if there was none.
#[tauri::command]
pub async fn monitors_delete(service: Service<'_>, id: MonitorId) -> CommandResult<bool> {
    blocking(&service, move |m| m.delete(id)).await
}

/// Pauses or resumes all monitoring (recorded as a gap).
#[tauri::command]
pub fn monitors_pause(service: Service<'_>, paused: bool) {
    service.pause(paused);
}

/// Runs a monitor now, off its schedule.
#[tauri::command]
pub fn monitors_run_now(service: Service<'_>, id: MonitorId) {
    service.run_now(id);
}

/// The scheduler's state, the packet budget and the database's size.
#[tauri::command]
pub async fn monitors_status(service: Service<'_>) -> CommandResult<MonitorsStatus> {
    blocking(&service, |m| m.status()).await
}

/// Gaps (sleep, network change, metered, offline, paused, not running) overlapping
/// `[from, to)`.
#[tauri::command]
pub async fn monitors_gaps(
    service: Service<'_>,
    from: i64,
    to: i64,
) -> CommandResult<Vec<GapView>> {
    blocking(&service, move |m| m.gaps(from, to)).await
}

/// A chart series of `[from, to)` as binary (layout in `monitors/series.rs`). `resolution`
/// (`raw`, `1m`, `5m`, `1h`) is chosen automatically when missing (ADR 006).
#[tauri::command]
pub async fn monitors_series(
    service: Service<'_>,
    id: MonitorId,
    from: i64,
    to: i64,
    resolution: Option<String>,
) -> CommandResult<tauri::ipc::Response> {
    blocking(&service, move |m| {
        m.series(id, from, to, resolution.as_deref())
    })
    .await
    .map(tauri::ipc::Response::new)
}
