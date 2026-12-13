//! MyNetDiag desktop app: Tauri 2 shell around the Rust core and the React UI (app/ui).
//!
//! ADR 015: commands (`commands/`, one module per tab), the live event stream (`events`), the
//! measurement engine (`engine`), scans (`scan`), the database (`db`), the Permission status
//! screen (`permissions`) and the tray (`tray`). Closing the main window hides it; the app runs
//! until "Quit" in the tray or the app menu (DESIGN §5.4).

// No console window next to the app on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod db;
mod engine;
mod events;
mod permissions;
mod scan;
#[cfg(feature = "wifi-spike")]
mod spike;
#[cfg(feature = "spikes")]
mod spikes;
mod state;
mod tray;

use tauri::Manager;

fn main() {
    #[cfg(feature = "spikes")]
    let spike = {
        let args: Vec<String> = std::env::args().skip(1).collect();
        match spikes::parse_args(&args) {
            Ok(spikes::Mode::Report(files)) => std::process::exit(spikes::report(&files)),
            Ok(mode) => mode,
            Err(e) => {
                eprintln!("{e}");
                std::process::exit(2);
            }
        }
    };

    let builder = tauri::Builder::default()
        .setup(move |app| {
            commands::i18n::prepare_translations_dir(app.handle());
            app.manage(state::AppState::new(db::data_dir(app.handle()).as_deref())?);
            commands::setup(app)?;
            // Without a tray (some Linux desktops), closing the window quits instead.
            if let Err(e) = tray::create(app.handle()) {
                eprintln!("tray: {e}");
            }
            #[cfg(feature = "wifi-spike")]
            spike::start(app.handle());
            #[cfg(feature = "spikes")]
            spikes::setup(app, spike)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // The main window hides to the tray; monitoring continues (DESIGN §5.4).
            if let tauri::WindowEvent::CloseRequested { api, .. } = event
                && window.label() == "main"
                && tray::available()
            {
                api.prevent_close();
                let _ = window.hide();
            }
        });
    #[cfg(feature = "spikes")]
    let builder = {
        let _ = commands::handler; // replaced by spikes::handler(), which includes it
        builder.invoke_handler(spikes::handler())
    };
    #[cfg(not(feature = "spikes"))]
    let builder = builder.invoke_handler(commands::handler());

    // `freezePrototype` is off in tauri.conf.json: ECharts 6 throws with a frozen
    // Object.prototype (ADR 006; ADR 003 amended in S11).
    let context = tauri::generate_context!();

    let app = builder
        .build(context)
        .expect("error while building MyNetDiag");
    app.run(|_app, _event| {
        // macOS: a click on the Dock icon shows the hidden window again.
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen { .. } = _event {
            tray::show_main(_app);
        }
    });
}
