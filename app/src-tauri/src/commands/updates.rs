//! Commands of the Settings tab's Updates section (S25, ADR 028). The logic is in
//! `crate::updates`; the UI never talks to the updater plugin itself (ADR 003).

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use super::{CommandError, CommandResult};
use crate::state::AppState;
use crate::updates::{self, Channel, InstallKind, LastCheck, Pending, UpdateInfo, UpdateSettings};

/// What the Updates section shows.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdatesView {
    /// This build has the updater's public key (release builds); without it nothing is checked.
    pub configured: bool,
    pub current_version: String,
    pub settings: UpdateSettings,
    pub install: InstallKind,
    pub last_check: Option<LastCheck>,
    /// The update the last check found in this session, ready to install.
    pub pending: Option<String>,
    /// The version installed in this session; a restart finishes it.
    pub installed: Option<String>,
    pub releases_page: &'static str,
}

fn view(app: &AppHandle, state: &AppState) -> UpdatesView {
    let (settings, last_check) = {
        let db = state.db.lock();
        (updates::read_settings(&db), updates::read_last_check(&db))
    };
    let pending = app.try_state::<Pending>();
    UpdatesView {
        configured: updates::configured(&updates::pubkey(app)),
        current_version: app.package_info().version.to_string(),
        settings,
        install: updates::install_kind(tauri::utils::platform::bundle_type()),
        last_check,
        pending: pending.as_ref().and_then(|p| p.version()),
        installed: pending.as_ref().and_then(|p| p.installed()),
        releases_page: updates::RELEASES_PAGE,
    }
}

/// The update settings and the state of the last check.
#[tauri::command]
pub fn updates_status(app: AppHandle, state: State<'_, AppState>) -> UpdatesView {
    view(&app, &state)
}

/// Saves the channel and whether to check automatically.
#[tauri::command]
pub fn updates_save(
    app: AppHandle,
    state: State<'_, AppState>,
    channel: Channel,
    auto_check: bool,
) -> CommandResult<UpdatesView> {
    let settings = UpdateSettings {
        channel,
        auto_check,
    };
    updates::write_settings(&state.db.lock(), &settings)
        .map_err(|e| CommandError::with_detail("storage-failed", e))?;
    Ok(view(&app, &state))
}

/// What a check found.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CheckResult {
    pub update: Option<UpdateInfo>,
    pub status: UpdatesView,
}

/// Asks the update server of the chosen channel now (the user pressed "Check now").
#[tauri::command]
pub async fn updates_check(
    app: AppHandle,
    state: State<'_, AppState>,
) -> CommandResult<CheckResult> {
    let update = updates::check(&app).await.map_err(|e| match e {
        updates::CheckError::NotConfigured => CommandError::new("update-not-configured"),
        updates::CheckError::Failed(detail) => {
            CommandError::with_detail("update-check-failed", detail)
        }
    })?;
    Ok(CheckResult {
        update,
        status: view(&app, &state),
    })
}

/// Downloads, verifies and installs the update the last check found. On Windows the installer
/// closes the app.
#[tauri::command]
pub async fn updates_install(
    app: AppHandle,
    state: State<'_, AppState>,
) -> CommandResult<UpdatesView> {
    updates::install(&app).await.map_err(|e| match e {
        updates::InstallError::NothingPending => CommandError::new("update-none-pending"),
        updates::InstallError::Unsupported => CommandError::new("not-supported"),
        updates::InstallError::Failed(detail) => {
            CommandError::with_detail("update-install-failed", detail)
        }
    })?;
    Ok(view(&app, &state))
}

/// Restarts the app to finish an installed update.
#[tauri::command]
pub fn updates_restart(app: AppHandle) {
    app.restart();
}

/// Opens the releases page in the system's browser (where `.deb` and `.rpm` users and builds
/// without a key get new versions).
#[tauri::command]
pub fn updates_open_releases() -> CommandResult<()> {
    super::settings::open_url(updates::RELEASES_PAGE)
}
