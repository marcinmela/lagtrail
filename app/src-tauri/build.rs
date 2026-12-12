/// Commands the UI may call. Each one gets an `allow-<name>` permission that must be
/// granted in `capabilities/` (DESIGN §15). Keep in sync with `src/commands/mod.rs`.
const COMMANDS: &[&str] = &["i18n_catalog"];

/// `COMMANDS` plus the S04 spike commands (feature `spikes`, see `src/spikes/`). Their
/// permissions are granted at run time to the benchmark window only.
const COMMANDS_WITH_SPIKES: &[&str] = &["i18n_catalog", "spike_bench_write", "spike_bench_exit"];

fn main() {
    // `generate_context!` embeds the built UI and fails if the folder is missing. Creating
    // it lets `cargo test` / `cargo clippy` run without `npm run build`; the app itself is
    // always built through `npm run tauri build`, which builds the UI first.
    std::fs::create_dir_all("../ui/dist").expect("create app/ui/dist");

    let commands = if std::env::var_os("CARGO_FEATURE_SPIKES").is_some() {
        COMMANDS_WITH_SPIKES
    } else {
        COMMANDS
    };
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(commands)),
    )
    .expect("tauri-build failed");
}
