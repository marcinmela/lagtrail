//! Commands of the Tools tab (`app/ui/src/tabs/tools/`; DESIGN §7 H, ADR 018): ping,
//! traceroute/MTR, DNS query, TCP port, HTTP timing and "who is answering me", each one a run
//! on the probe engine that can be stopped and has a time limit, and "turn into a monitor".
//!
//! A run is started with `tools_start`, stopped with `tools_stop` and read with `tools_run`;
//! the `toolUpdated` event announces each change. Runs are kept in memory only.

mod monitor;
mod probes;
mod request;
mod runs;
#[cfg(test)]
mod tests;
mod view;

use std::time::Duration;

use tauri::{Manager, State};

use super::{CommandError, CommandResult};
use crate::state::AppState;

pub use request::ToolRequest;
pub use runs::{ToolRun, ToolRunId, ToolRuns};

/// Manages the runs' state (called from `commands::setup`).
pub fn setup(app: &mut tauri::App) {
    let bus = app.state::<AppState>().bus.clone();
    app.manage(ToolRuns::new(bus));
}

fn invalid(e: request::Invalid) -> CommandError {
    CommandError::with_detail("tools-invalid-request", e.0)
}

/// Starts a tool. Fails with `tools-invalid-request` (detail: the field) or `tools-busy` (too
/// many runs at once).
#[tauri::command]
pub fn tools_start(
    state: State<'_, AppState>,
    runs: State<'_, ToolRuns>,
    request: ToolRequest,
) -> CommandResult<ToolRunId> {
    let request = request.normalized();
    request.validate().map_err(invalid)?;
    let (id, cancel, reporter) = runs.begin(request.clone()).map_err(|e| match e {
        runs::StartError::Busy => CommandError::new("tools-busy"),
    })?;
    let service = runs.inner().clone();
    let spawned = state.engine.spawn(move |prober| async move {
        let job = {
            let (resolved, publish) = (reporter.clone(), reporter);
            let cancel = cancel.clone();
            async move {
                probes::run(
                    &prober,
                    &request,
                    &cancel,
                    |address| resolved.resolved(address),
                    |result| publish.publish(result),
                )
                .await
            }
        };
        service.drive(id, cancel, job).await;
    });
    if !spawned {
        runs.finish(
            id,
            runs::RunState::Failed,
            Some(runs::RunFailure::Interrupted),
        );
        return Err(CommandError::new("engine-stopped"));
    }
    Ok(id)
}

/// Stops a run; it ends with what it measured. `false` if it is not running.
#[tauri::command]
pub fn tools_stop(runs: State<'_, ToolRuns>, id: ToolRunId) -> bool {
    runs.stop(id)
}

/// One run, if it is still kept.
#[tauri::command]
pub fn tools_run(runs: State<'_, ToolRuns>, id: ToolRunId) -> Option<ToolRun> {
    runs.get(id)
}

/// The kept runs, oldest first (a reloaded window finds the running ones here).
#[tauri::command]
pub fn tools_runs(runs: State<'_, ToolRuns>) -> Vec<ToolRun> {
    runs.list()
}

/// The system's DNS servers, for the DNS tool's server list.
#[tauri::command]
pub async fn tools_dns_servers() -> CommandResult<Vec<String>> {
    use mynetdiag_platform::local::{Options, snapshot};
    tauri::async_runtime::spawn_blocking(|| {
        // Without the Local Network check: tens of milliseconds, no packets.
        let local = snapshot(Options {
            local_network_check: false,
        });
        local
            .dns
            .ok()
            .map(|config| config.default_servers().to_vec())
            .unwrap_or_default()
    })
    .await
    .map_err(|e| CommandError::with_detail("check-failed", e))
}

/// Saves `request` as a paused monitor (S15 schedules it once it is turned on). `intervalMs`
/// defaults to the kind's (DESIGN §10.1). Returns the monitor's id. Fails with
/// `tools-monitor-unsupported` (detail: why) for a request a monitor cannot repeat.
#[tauri::command]
pub fn tools_save_monitor(
    state: State<'_, AppState>,
    request: ToolRequest,
    interval_ms: Option<u64>,
) -> CommandResult<i64> {
    let request = request.normalized();
    request.validate().map_err(invalid)?;
    if let Some(ms) = interval_ms
        && (ms < monitor::INTERVAL_MS.0 || ms > monitor::INTERVAL_MS.1)
    {
        return Err(invalid(request::Invalid("interval")));
    }
    let store = state.db.lock();
    monitor::save(&store, &request, interval_ms.map(Duration::from_millis)).map_err(|e| match e {
        monitor::SaveError::Unsupported(why) => {
            CommandError::with_detail("tools-monitor-unsupported", why.0)
        }
        monitor::SaveError::Storage(e) => CommandError::with_detail("storage-failed", e),
    })
}
