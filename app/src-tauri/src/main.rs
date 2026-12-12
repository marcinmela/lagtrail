//! MyNetDiag desktop app: Tauri 2 shell around the Rust core and the React UI (app/ui).

// No console window next to the app on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
#[cfg(feature = "wifi-spike")]
mod spike;
#[cfg(feature = "spikes")]
mod spikes;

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

    #[cfg(feature = "spikes")]
    let charts_bench = matches!(spike, spikes::Mode::ChartsBench(_));

    let builder = tauri::Builder::default().setup(move |app| {
        commands::i18n::prepare_translations_dir(app.handle());
        #[cfg(feature = "wifi-spike")]
        spike::start(app.handle());
        #[cfg(feature = "spikes")]
        spikes::setup(app, spike)?;
        Ok(())
    });
    #[cfg(feature = "spikes")]
    let builder = {
        let _ = commands::handler; // replaced by spikes::handler(), which includes it
        builder.invoke_handler(spikes::handler())
    };
    #[cfg(not(feature = "spikes"))]
    let builder = builder.invoke_handler(commands::handler());

    #[allow(unused_mut)]
    let mut context = tauri::generate_context!();
    #[cfg(feature = "spikes")]
    if charts_bench {
        // ECharts 6 throws at import with a frozen Object.prototype (ADR 006).
        context.config_mut().app.security.freeze_prototype = false;
    }

    builder.run(context).expect("error while running MyNetDiag");
}
