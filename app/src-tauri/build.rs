//! Builds the command allowlist from the source (ADR 015, docs/CONTRIBUTING-TABS.md).
//!
//! Every `#[tauri::command]` in `src/commands/<module>.rs` is found here. The build:
//! - requires its name to start with `<module>_`;
//! - requires `allow-<name>` (underscores as hyphens) in `capabilities/<module>.json`;
//! - declares it to Tauri, so it is refused unless a capability grants it (DESIGN §15);
//! - registers it in the invoke handler: `$OUT_DIR/commands.rs` defines the macro
//!   `app_commands!`, which `src/commands/mod.rs` expands.
//!
//! So adding a command takes no edit outside the module's own two files.

use std::fmt::Write as _;
use std::path::Path;

/// The S04 spike commands (feature `spikes`, see `src/spikes/`). Their permissions are granted at
/// run time to the benchmark window only.
const SPIKE_COMMANDS: &[&str] = &["spike_bench_write", "spike_bench_exit"];

/// A command found in `src/commands/`.
struct Command {
    module: String,
    name: String,
}

fn main() {
    // `generate_context!` embeds the built UI and fails if the folder is missing. Creating
    // it lets `cargo test` / `cargo clippy` run without `npm run build`; the app itself is
    // always built through `npm run tauri build`, which builds the UI first.
    std::fs::create_dir_all("../ui/dist").expect("create app/ui/dist");

    println!("cargo:rerun-if-changed=src/commands");
    println!("cargo:rerun-if-changed=capabilities");
    let commands = discover(Path::new("src/commands"));
    let errors = check(&commands, Path::new("capabilities"));
    assert!(
        errors.is_empty(),
        "command allowlist (docs/CONTRIBUTING-TABS.md):\n{}",
        errors.join("\n")
    );

    let out = std::env::var("OUT_DIR").expect("OUT_DIR");
    std::fs::write(
        Path::new(&out).join("commands.rs"),
        handler_macro(&commands),
    )
    .expect("write commands.rs");

    // `AppManifest::commands` takes a `'static` list; a build script may leak.
    let mut names: Vec<&'static str> = commands
        .iter()
        .map(|c| &*Box::leak(c.name.clone().into_boxed_str()))
        .collect();
    if std::env::var_os("CARGO_FEATURE_SPIKES").is_some() {
        names.extend_from_slice(SPIKE_COMMANDS);
    }
    let names: &'static [&'static str] = Box::leak(names.into_boxed_slice());
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(names)),
    )
    .expect("tauri-build failed");
}

/// Every `#[tauri::command]` function in the modules of `dir`, sorted by module and name.
fn discover(dir: &Path) -> Vec<Command> {
    let mut files: Vec<_> = std::fs::read_dir(dir)
        .expect("read src/commands")
        .map(|e| e.expect("dir entry").path())
        .filter(|p| p.extension().is_some_and(|e| e == "rs"))
        .filter(|p| p.file_stem().is_some_and(|s| s != "mod"))
        .collect();
    files.sort();
    let mut commands = Vec::new();
    for path in files {
        let module = path.file_stem().unwrap().to_string_lossy().into_owned();
        let source = std::fs::read_to_string(&path).expect("read command module");
        for name in command_names(&source).unwrap_or_else(|line| {
            panic!("{}:{line}: #[tauri::command] without a fn", path.display())
        }) {
            commands.push(Command {
                module: module.clone(),
                name,
            });
        }
    }
    commands
}

/// Names of the functions after each `#[tauri::command]` attribute. Doc comments and other
/// attributes may sit between the two. `Err(line)` when no `fn` follows.
fn command_names(source: &str) -> Result<Vec<String>, usize> {
    let lines: Vec<&str> = source.lines().collect();
    let mut names = Vec::new();
    let mut i = 0;
    while i < lines.len() {
        let line = lines[i].trim();
        if line.starts_with("#[tauri::command") {
            let start = i + 1;
            let name = lines[i + 1..]
                .iter()
                .map(|l| l.trim())
                .find(|l| !(l.starts_with("#[") || l.starts_with("//")))
                .and_then(fn_name)
                .ok_or(start)?;
            names.push(name);
        }
        i += 1;
    }
    Ok(names)
}

/// `pub async fn scan_start(` → `scan_start`.
fn fn_name(line: &str) -> Option<String> {
    let rest = &line[line.find("fn ")? + 3..];
    let end = rest.find(|c: char| !(c.is_alphanumeric() || c == '_'))?;
    (end > 0).then(|| rest[..end].to_owned())
}

/// The naming rule and the capability of every command.
fn check(commands: &[Command], capabilities: &Path) -> Vec<String> {
    let mut errors = Vec::new();
    for c in commands {
        if !c.name.starts_with(&format!("{}_", c.module)) {
            errors.push(format!(
                "command `{}` in src/commands/{}.rs must be named `{}_…`",
                c.name, c.module, c.module
            ));
            continue;
        }
        let file = capabilities.join(format!("{}.json", c.module));
        let permission = format!("\"allow-{}\"", c.name.replace('_', "-"));
        match std::fs::read_to_string(&file) {
            Ok(text) if text.contains(&permission) => {}
            Ok(_) => errors.push(format!(
                "command `{}`: add {permission} to {}",
                c.name,
                file.display()
            )),
            Err(_) => errors.push(format!(
                "command `{}`: create {} granting {permission} to the main window",
                c.name,
                file.display()
            )),
        }
    }
    errors
}

/// `app_commands!(extra…)` expands to `tauri::generate_handler!` over every discovered
/// command plus `extra`.
fn handler_macro(commands: &[Command]) -> String {
    let mut paths = String::new();
    for c in commands {
        let _ = writeln!(
            paths,
            "            crate::commands::{}::{},",
            c.module, c.name
        );
    }
    format!(
        "// Generated by build.rs from src/commands/*.rs. Do not edit.\n\
         macro_rules! app_commands {{\n    ($($extra:tt)*) => {{\n        \
         tauri::generate_handler![\n{paths}            $($extra)*\n        ]\n    }};\n}}\n"
    )
}
