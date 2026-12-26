//! `cargo xtask install` and `cargo xtask uninstall [--purge]` (ADR 030): a local build of the app
//! in the user's own applications folder, without an installer.
//!
//! Everything an operating system decides (paths, how a bundle is copied, how a running app is
//! found) is behind [`Platform`]; `macos.rs` is the only implementation until S23 (Windows) and
//! S24 (Linux). The product name and the identifier come from `tauri.conf.json`.
//!
//! `--purge` deletes real measurement history that cannot be recovered, so it lists every path
//! first and goes on only after the product's name is typed at a terminal.

use std::fs::{File, TryLockError};
use std::io::{self, BufRead, IsTerminal, Write};
use std::path::{Path, PathBuf};
use std::process::Command;

use serde_json::Value;

mod macos;

pub const USAGE: &str = "\
  cargo xtask install [--no-build] [--home <dir>]
                                          Build the app and copy it to your applications folder
  cargo xtask uninstall [--purge] [--home <dir>]
                                          Remove that copy; --purge also deletes the app's data
                                          (asks first). --home acts on another home folder
";

/// What `tauri.conf.json` calls the app.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct App {
    pub name: String,
    pub identifier: String,
}

impl App {
    pub fn read(root: &Path) -> Result<App, String> {
        let file = root.join("app/src-tauri/tauri.conf.json");
        let text =
            std::fs::read_to_string(&file).map_err(|e| format!("{}: {e}", file.display()))?;
        App::parse(&text).map_err(|e| format!("{}: {e}", file.display()))
    }

    /// Both values become parts of paths that are deleted, so anything unusual is refused.
    fn parse(text: &str) -> Result<App, String> {
        let config: Value = serde_json::from_str(text).map_err(|e| e.to_string())?;
        let field = |key: &str| {
            config
                .get(key)
                .and_then(Value::as_str)
                .map(str::to_owned)
                .ok_or_else(|| format!("no {key}"))
        };
        let (name, identifier) = (field("productName")?, field("identifier")?);
        let name_ok = !name.trim().is_empty()
            && !name.starts_with('.')
            && !name.contains(['/', '\\', ':'])
            && !name.contains(char::is_control);
        if !name_ok {
            return Err(format!("productName {name:?} cannot be used in a path"));
        }
        let identifier_ok = identifier.split('.').count() >= 2
            && identifier.split('.').all(|part| {
                !part.is_empty() && part.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
            });
        if !identifier_ok {
            return Err(format!(
                "identifier {identifier:?} cannot be used in a path"
            ));
        }
        Ok(App { name, identifier })
    }
}

/// What differs between operating systems. S23 and S24 add their own and a line in [`platform`].
trait Platform {
    /// Where `install` puts the app.
    fn installed(&self, app: &App, home: &Path) -> PathBuf;
    /// Places another installer may have used. Only reported, never removed.
    fn elsewhere(&self, app: &App) -> Vec<PathBuf>;
    /// The folder of the database (Tauri's `app_data_dir`).
    fn data_dir(&self, app: &App, home: &Path) -> PathBuf;
    /// What else the app and its web view keep for the user (caches, preferences).
    fn other_data(&self, app: &App, home: &Path) -> Vec<PathBuf>;
    /// Arguments of `tauri build` for the bundle that `install` copies.
    fn build_args(&self) -> &'static [&'static str];
    /// Environment of that build: name and value, set only when the variable is not set yet.
    fn build_env(&self) -> &'static [(&'static str, &'static str)];
    /// The bundle that build leaves in Cargo's target folder.
    fn bundle(&self, app: &App, target: &Path) -> PathBuf;
    /// The identifier an installed app carries; `None` when it is not an app with one.
    fn identifier_of(&self, installed: &Path) -> Option<String>;
    /// Whether a process runs from the installed app.
    fn is_running(&self, installed: &Path) -> Result<bool, String>;
    /// Copies a bundle, keeping its signature valid.
    fn copy(&self, bundle: &Path, to: &Path) -> Result<(), String>;
}

fn platform() -> Result<&'static dyn Platform, String> {
    platform_for(std::env::consts::OS)
}

fn platform_for(os: &str) -> Result<&'static dyn Platform, String> {
    match os {
        "macos" => Ok(&macos::MacOs),
        _ => Err(format!(
            "install and uninstall are not supported on {os} yet, only on macOS. \
             Build the app with `npm run tauri build` and use the installer it writes to \
             target/release/bundle/"
        )),
    }
}

#[derive(Debug, Default, PartialEq, Eq)]
struct Options {
    no_build: bool,
    purge: bool,
    home: Option<PathBuf>,
}

fn options(command: &str, args: &[&str]) -> Result<Options, String> {
    let mut options = Options::default();
    let mut iter = args.iter();
    while let Some(arg) = iter.next() {
        match (command, *arg) {
            ("install", "--no-build") => options.no_build = true,
            ("uninstall", "--purge") => options.purge = true,
            (_, "--home") => {
                let dir = iter.next().ok_or("--home needs a folder")?;
                options.home = Some(PathBuf::from(dir));
            }
            _ => return Err(format!("{command} does not take {arg}")),
        }
    }
    Ok(options)
}

/// `command` is `install` or `uninstall`.
pub fn run(command: &str, args: &[&str], root: &Path) -> Result<(), String> {
    if args.iter().any(|arg| matches!(*arg, "-h" | "--help")) {
        print!("{USAGE}");
        return Ok(());
    }
    let options = options(command, args)?;
    let platform = platform()?;
    let app = App::read(root)?;
    let home = match options.home {
        Some(dir) => dir
            .canonicalize()
            .map_err(|e| format!("--home {}: {e}", dir.display()))?,
        None => std::env::home_dir()
            .filter(|dir| dir.is_absolute())
            .ok_or("cannot find your home folder")?,
    };
    match command {
        "install" => install(platform, &app, &home, root, options.no_build),
        _ => uninstall(platform, &app, &home, options.purge, &mut Terminal),
    }
}

fn install(
    platform: &dyn Platform,
    app: &App,
    home: &Path,
    root: &Path,
    no_build: bool,
) -> Result<(), String> {
    let to = platform.installed(app, home);
    // Before the build, which takes minutes.
    check_replaceable(platform, app, home, &to)?;
    let bundle = platform.bundle(app, &target_dir(root)?);
    if !no_build {
        // So that a build that writes elsewhere cannot leave an older bundle to be installed.
        remove(&bundle)?;
        build(platform, root)?;
    }
    if platform.identifier_of(&bundle).as_deref() != Some(app.identifier.as_str()) {
        let hint = if no_build {
            "run without --no-build"
        } else {
            "the build wrote it elsewhere; is Cargo's build.target set?"
        };
        return Err(format!(
            "no {} bundle at {}; {hint}",
            app.name,
            bundle.display()
        ));
    }
    check_replaceable(platform, app, home, &to)?;
    replace(platform, &bundle, &to)?;
    println!("Installed {}", shown(&to, home));
    Ok(())
}

/// The installed copy may be replaced or removed: it is this app, and it is not running.
fn check_replaceable(
    platform: &dyn Platform,
    app: &App,
    home: &Path,
    installed: &Path,
) -> Result<(), String> {
    if !present(installed)? {
        return Ok(());
    }
    match platform.identifier_of(installed) {
        Some(id) if id == app.identifier => {}
        other => {
            return Err(format!(
                "{} is {}, not {}; left as it is",
                shown(installed, home),
                other.as_deref().unwrap_or("not an app"),
                app.identifier
            ));
        }
    }
    if platform.is_running(installed)? {
        return Err(format!("{} is running; quit it first", app.name));
    }
    Ok(())
}

fn build(platform: &dyn Platform, root: &Path) -> Result<(), String> {
    if !root.join("node_modules/@tauri-apps/cli").is_dir() {
        return Err("the Tauri CLI is missing; run `npm ci` first".into());
    }
    let mut command = Command::new(if cfg!(windows) { "npm.cmd" } else { "npm" });
    command
        .args(["run", "tauri", "--", "build"])
        .args(platform.build_args())
        .current_dir(root);
    for (key, value) in platform.build_env() {
        if std::env::var_os(key).is_none_or(|v| v.is_empty()) {
            command.env(key, value);
        }
    }
    let status = command.status().map_err(|e| format!("npm: {e}"))?;
    if !status.success() {
        return Err(format!("the build failed ({status})"));
    }
    Ok(())
}

/// Cargo's target folder, wherever the user's Cargo settings put it.
fn target_dir(root: &Path) -> Result<PathBuf, String> {
    let cargo = std::env::var_os("CARGO").unwrap_or_else(|| "cargo".into());
    let output = Command::new(cargo)
        .args(["metadata", "--no-deps", "--format-version", "1"])
        .current_dir(root)
        .output()
        .map_err(|e| format!("cargo metadata: {e}"))?;
    let metadata: Value = serde_json::from_slice(&output.stdout)
        .map_err(|_| String::from_utf8_lossy(&output.stderr).into_owned())?;
    metadata
        .get("target_directory")
        .and_then(Value::as_str)
        .map(PathBuf::from)
        .ok_or_else(|| "cargo metadata names no target folder".into())
}

/// Hidden names next to the installed app, for the time a copy or a removal takes. One is left
/// behind only when that was cut short; the next `install` or `uninstall` clears it.
const INSTALLING: &str = "installing";
const PREVIOUS: &str = "previous";
const REMOVING: &str = "removing";

fn sibling(installed: &Path, suffix: &str) -> PathBuf {
    let name = installed.file_name().unwrap_or_default().to_string_lossy();
    installed.with_file_name(format!(".{name}.{suffix}"))
}

/// Copies next to the destination first and then renames, so a failed copy never leaves half an
/// app, and the previous copy comes back if the last step fails.
fn replace(platform: &dyn Platform, bundle: &Path, to: &Path) -> Result<(), String> {
    let parent = to
        .parent()
        .ok_or_else(|| format!("{} is not a place for an app", to.display()))?;
    let (new, old) = (sibling(to, INSTALLING), sibling(to, PREVIOUS));
    std::fs::create_dir_all(parent).map_err(|e| format!("{}: {e}", parent.display()))?;
    // Left by a run that was cut short. The previous copy goes back if nothing took its place.
    remove(&new)?;
    remove(&sibling(to, REMOVING))?;
    if present(&old)? {
        if present(to)? {
            remove(&old)?;
        } else {
            rename(&old, to)?;
        }
    }
    if let Err(e) = platform.copy(bundle, &new) {
        let _ = remove(&new);
        return Err(e);
    }
    let replaced = present(to)?;
    if replaced {
        rename(to, &old)?;
    }
    if let Err(e) = rename(&new, to) {
        if replaced {
            rename(&old, to)?;
        }
        return Err(e);
    }
    // The new copy is in place, so this is no failure of the install.
    if let Err(e) = remove(&old) {
        eprintln!("Note: part of the previous copy is left: {e}");
    }
    Ok(())
}

fn rename(from: &Path, to: &Path) -> Result<(), String> {
    std::fs::rename(from, to)
        .map_err(|e| format!("moving {} to {}: {e}", from.display(), to.display()))
}

/// Asks the user before data is deleted. A trait, so the tests can answer.
trait Confirm {
    /// Whether someone is there to answer.
    fn interactive(&self) -> bool;
    fn ask(&mut self, question: &str) -> io::Result<String>;
}

struct Terminal;

impl Confirm for Terminal {
    fn interactive(&self) -> bool {
        io::stdin().is_terminal() && io::stdout().is_terminal()
    }

    fn ask(&mut self, question: &str) -> io::Result<String> {
        print!("{question}");
        io::stdout().flush()?;
        let mut line = String::new();
        io::stdin().lock().read_line(&mut line)?;
        Ok(line)
    }
}

fn uninstall(
    platform: &dyn Platform,
    app: &App,
    home: &Path,
    purge: bool,
    confirm: &mut dyn Confirm,
) -> Result<(), String> {
    let installed = platform.installed(app, home);
    let data_dir = platform.data_dir(app, home);
    let check = || {
        check_replaceable(platform, app, home, &installed)?;
        if purge && in_use(&data_dir)? {
            return Err(format!(
                "{} is running (its data is in use); quit it first",
                app.name
            ));
        }
        Ok(())
    };
    check()?;

    let leftovers = [INSTALLING, PREVIOUS, REMOVING].map(|suffix| sibling(&installed, suffix));
    let mut targets = existing(std::iter::once(installed.clone()).chain(leftovers))?;
    let mut data = Vec::new();
    if purge {
        let all = std::iter::once(data_dir.clone()).chain(platform.other_data(app, home));
        data = existing(all)?;
    }
    // Before the question: another copy uses the same data.
    for other in platform.elsewhere(app) {
        if platform.identifier_of(&other).as_deref() == Some(app.identifier.as_str()) {
            println!(
                "Note: another copy, in {}, stays (not installed by this command). It uses the \
                 same data.",
                other.display()
            );
        }
    }
    if !data.is_empty() {
        if !confirm.interactive() {
            return Err(
                "--purge deletes data for good and asks first, so it needs a terminal; \
                 nothing was deleted"
                    .into(),
            );
        }
        println!(
            "This deletes for good, in the home folder {}:",
            home.display()
        );
        for path in targets.iter().chain(&data) {
            println!("  {}", described(path, home));
        }
        println!(
            "The app's data is your measurement history. It cannot be recovered.\n\
             Folders chosen with LAGTRAIL_DATA_DIR are not touched."
        );
        let answer = confirm
            .ask(&format!("Type {} to delete all of this: ", app.name))
            .map_err(|e| format!("no answer: {e}; nothing was deleted"))?;
        if answer.trim() != app.name {
            return Err("not confirmed; nothing was deleted".into());
        }
        // The app may have been started while the question was open.
        check()?;
    }
    targets.extend(data);

    for path in &targets {
        if *path == installed {
            // Renamed first: a removal cut short must not leave half an app under its name.
            let removing = sibling(&installed, REMOVING);
            remove(&removing)?;
            rename(&installed, &removing)?;
            remove(&removing)?;
        } else {
            remove(path)?;
        }
        println!("Removed {}", shown(path, home));
    }
    if targets.is_empty() {
        println!("Nothing to remove: no {}", shown(&installed, home));
    }
    if !purge && present(&data_dir)? {
        println!(
            "Kept the app's data in {} (--purge deletes it)",
            shown(&data_dir, home)
        );
    }
    Ok(())
}

fn existing(paths: impl Iterator<Item = PathBuf>) -> Result<Vec<PathBuf>, String> {
    let mut found = Vec::new();
    for path in paths {
        if present(&path)? {
            found.push(path);
        }
    }
    Ok(found)
}

/// Whether a running app holds a lock in its data folder (ADR 019). This also finds copies started
/// from elsewhere, such as `npm run tauri dev`, which share the folder.
fn in_use(data_dir: &Path) -> Result<bool, String> {
    if !present(data_dir)? {
        return Ok(false);
    }
    let failed = |e: io::Error| format!("{}: {e}", data_dir.display());
    for entry in std::fs::read_dir(data_dir).map_err(failed)? {
        let path = entry.map_err(failed)?.path();
        if path.extension().is_some_and(|e| e == "lock") {
            let file = File::open(&path).map_err(failed)?;
            match file.try_lock() {
                Ok(()) => {}
                Err(TryLockError::WouldBlock) => return Ok(true),
                Err(TryLockError::Error(e)) => return Err(failed(e)),
            }
        }
    }
    Ok(false)
}

/// Whether there is anything at `path`, a dangling link included. Not being allowed to look is an
/// error: "nothing to delete" must be true.
fn present(path: &Path) -> Result<bool, String> {
    match path.symlink_metadata() {
        Ok(_) => Ok(true),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(format!("{}: {e}", path.display())),
    }
}

/// Removes a file or a folder with its content. A link is removed itself, never what it points to.
fn remove(path: &Path) -> Result<(), String> {
    let result = match path.symlink_metadata() {
        Ok(meta) if meta.is_dir() => std::fs::remove_dir_all(path),
        Ok(_) => std::fs::remove_file(path),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e),
    };
    result.map_err(|e| format!("{}: {e}", path.display()))
}

/// The path with `~` for the home folder.
fn shown(path: &Path, home: &Path) -> String {
    match path.strip_prefix(home) {
        Ok(rest) => Path::new("~").join(rest).display().to_string(),
        Err(_) => path.display().to_string(),
    }
}

/// The path with what deleting it means: the size and number of files, or a link.
fn described(path: &Path, home: &Path) -> String {
    let what = match path.symlink_metadata() {
        Ok(meta) if meta.is_symlink() => "a link; what it points to stays".to_owned(),
        _ => match measure(path) {
            Ok((files, bytes)) => {
                let plural = if files == 1 { "" } else { "s" };
                format!("{files} file{plural}, {:.1} MB", bytes as f64 / 1e6)
            }
            Err(e) => format!("size unknown: {e}"),
        },
    };
    format!("{} ({what})", shown(path, home))
}

/// Files and bytes at or below `path`; links are not followed.
fn measure(path: &Path) -> io::Result<(u64, u64)> {
    let meta = path.symlink_metadata()?;
    if !meta.is_dir() {
        return Ok((1, meta.len()));
    }
    let mut total = (0, 0);
    for entry in std::fs::read_dir(path)? {
        let (files, bytes) = measure(&entry?.path())?;
        total = (total.0 + files, total.1 + bytes);
    }
    Ok(total)
}

#[cfg(test)]
mod tests;
