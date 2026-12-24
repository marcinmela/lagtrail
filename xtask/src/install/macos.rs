//! macOS: `~/Applications/<name>.app`, the user's own applications folder, so no password is
//! needed and a copy from the `.dmg` in `/Applications` stays apart.

use std::path::{Path, PathBuf};
use std::process::Command;

use super::{App, Platform};

pub struct MacOs;

impl Platform for MacOs {
    fn installed(&self, app: &App, home: &Path) -> PathBuf {
        home.join("Applications").join(bundle_name(app))
    }

    fn elsewhere(&self, app: &App) -> Vec<PathBuf> {
        vec![Path::new("/Applications").join(bundle_name(app))]
    }

    fn data_dir(&self, app: &App, home: &Path) -> PathBuf {
        home.join("Library/Application Support")
            .join(&app.identifier)
    }

    fn other_data(&self, app: &App, home: &Path) -> Vec<PathBuf> {
        let id = &app.identifier;
        let library = home.join("Library");
        vec![
            library.join("Caches").join(id),
            library.join("HTTPStorages").join(id),
            library
                .join("HTTPStorages")
                .join(format!("{id}.binarycookies")),
            library.join("Logs").join(id),
            library.join("Preferences").join(format!("{id}.plist")),
            library
                .join("Saved Application State")
                .join(format!("{id}.savedState")),
            library.join("WebKit").join(id),
        ]
    }

    fn build_args(&self) -> &'static [&'static str] {
        &["--bundles", "app"]
    }

    /// Ad-hoc signing as in the release builds (ADR 028 §5): it binds the identifier and the
    /// entitlements to the bundle.
    fn build_env(&self) -> &'static [(&'static str, &'static str)] {
        &[("APPLE_SIGNING_IDENTITY", "-")]
    }

    fn bundle(&self, app: &App, target: &Path) -> PathBuf {
        target.join("release/bundle/macos").join(bundle_name(app))
    }

    fn identifier_of(&self, installed: &Path) -> Option<String> {
        let plist = std::fs::read_to_string(installed.join("Contents/Info.plist")).ok()?;
        plist_string(&plist, "CFBundleIdentifier")
    }

    fn is_running(&self, installed: &Path) -> Result<bool, String> {
        let output = Command::new("/bin/ps")
            .args(["-axo", "comm="])
            .output()
            .map_err(|e| format!("ps: {e}"))?;
        if !output.status.success() {
            return Err(format!("ps failed ({})", output.status));
        }
        Ok(runs_from(
            &String::from_utf8_lossy(&output.stdout),
            installed,
        ))
    }

    fn copy(&self, bundle: &Path, to: &Path) -> Result<(), String> {
        let status = Command::new("/usr/bin/ditto")
            .arg(bundle)
            .arg(to)
            .status()
            .map_err(|e| format!("ditto: {e}"))?;
        if !status.success() {
            return Err(format!("copying to {} failed ({status})", to.display()));
        }
        Ok(())
    }
}

fn bundle_name(app: &App) -> String {
    format!("{}.app", app.name)
}

/// The `<string>` after `<key>key</key>` in an XML property list, which is what Tauri writes.
fn plist_string(plist: &str, key: &str) -> Option<String> {
    let (_, rest) = plist.split_once(&format!("<key>{key}</key>"))?;
    let (value, _) = rest
        .trim_start()
        .strip_prefix("<string>")?
        .split_once("</string>")?;
    Some(value.to_owned())
}

/// Whether a line of `ps -o comm=` (the path of each process's executable) is inside the app.
fn runs_from(processes: &str, installed: &Path) -> bool {
    processes
        .lines()
        .any(|line| Path::new(line.trim()).starts_with(installed))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_identifier_is_read_from_the_plist() {
        let plist = "<dict>\n  <key>CFBundleName</key>\n  <string>X</string>\n  \
                     <key>CFBundleIdentifier</key>\n  <string>org.example.app</string>\n</dict>";
        assert_eq!(
            plist_string(plist, "CFBundleIdentifier").as_deref(),
            Some("org.example.app")
        );
        assert_eq!(plist_string(plist, "CFBundleVersion"), None);
        assert_eq!(plist_string("<key>A</key><true/>", "A"), None);
    }

    #[test]
    fn a_process_counts_only_inside_this_app() {
        let app = Path::new("/tmp/h/Applications/My App.app");
        let inside = "/sbin/launchd\n/tmp/h/Applications/My App.app/Contents/MacOS/my-app\n";
        assert!(runs_from(inside, app));
        let others = "/Applications/My App.app/Contents/MacOS/my-app\n\
                      /tmp/h/Applications/My App.app.old/Contents/MacOS/my-app\n";
        assert!(!runs_from(others, app));
    }
}
