use std::cell::Cell;

use super::*;

const CONFIG: &str = r#"{"productName": "Sample", "identifier": "org.example.sample"}"#;

fn app() -> App {
    App::parse(CONFIG).unwrap()
}

/// macOS paths, with plain file copies and a scripted "is it running", so the tests run anywhere.
#[derive(Default)]
struct Fake {
    running: Cell<bool>,
    copy_fails: Cell<bool>,
}

impl Platform for Fake {
    fn installed(&self, app: &App, home: &Path) -> PathBuf {
        macos::MacOs.installed(app, home)
    }
    fn elsewhere(&self, _: &App) -> Vec<PathBuf> {
        Vec::new()
    }
    fn data_dir(&self, app: &App, home: &Path) -> PathBuf {
        macos::MacOs.data_dir(app, home)
    }
    fn other_data(&self, app: &App, home: &Path) -> Vec<PathBuf> {
        macos::MacOs.other_data(app, home)
    }
    fn build_args(&self) -> &'static [&'static str] {
        &[]
    }
    fn build_env(&self) -> &'static [(&'static str, &'static str)] {
        &[]
    }
    fn bundle(&self, app: &App, target: &Path) -> PathBuf {
        macos::MacOs.bundle(app, target)
    }
    fn identifier_of(&self, installed: &Path) -> Option<String> {
        macos::MacOs.identifier_of(installed)
    }
    fn is_running(&self, _: &Path) -> Result<bool, String> {
        Ok(self.running.get())
    }
    fn copy(&self, bundle: &Path, to: &Path) -> Result<(), String> {
        let contents = to.join("Contents");
        std::fs::create_dir_all(&contents).unwrap();
        if self.copy_fails.get() {
            return Err("disk full".into());
        }
        for file in ["Info.plist", "version"] {
            std::fs::copy(bundle.join("Contents").join(file), contents.join(file)).unwrap();
        }
        Ok(())
    }
}

/// Answers the question, or is no terminal at all.
struct Answer(Option<&'static str>, usize);

impl Confirm for Answer {
    fn interactive(&self) -> bool {
        self.0.is_some()
    }
    fn ask(&mut self, _: &str) -> io::Result<String> {
        self.1 += 1;
        Ok(format!("{}\n", self.0.unwrap()))
    }
}

fn bundle_at(path: &Path, identifier: &str, version: &str) {
    let contents = path.join("Contents");
    std::fs::create_dir_all(&contents).unwrap();
    std::fs::write(
        contents.join("Info.plist"),
        format!("<key>CFBundleIdentifier</key>\n<string>{identifier}</string>"),
    )
    .unwrap();
    std::fs::write(contents.join("version"), version).unwrap();
}

/// A home with the app, all its data and a neighbour's data.
fn full_home() -> tempfile::TempDir {
    let home = tempfile::tempdir().unwrap();
    let app = app();
    bundle_at(
        &Fake::default().installed(&app, home.path()),
        &app.identifier,
        "1",
    );
    let data = Fake::default().data_dir(&app, home.path());
    std::fs::create_dir_all(data.join("sub")).unwrap();
    std::fs::write(data.join("sample.sqlite3"), "history").unwrap();
    std::fs::write(data.join("sample.lock"), "").unwrap();
    for path in Fake::default().other_data(&app, home.path()) {
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, "x").unwrap();
    }
    std::fs::create_dir_all(neighbour(home.path())).unwrap();
    home
}

fn neighbour(home: &Path) -> PathBuf {
    home.join("Library/Application Support/org.example.sample2")
}

#[test]
fn the_real_config_names_the_app() {
    let root = crate::repo_root();
    let app = App::read(&root).unwrap();
    assert!(!app.name.is_empty() && app.identifier.contains('.'));
}

#[test]
fn names_that_would_leave_their_folder_are_refused() {
    for (name, id) in [
        ("", "org.example.a"),
        ("..", "org.example.a"),
        ("a/b", "org.example.a"),
        ("A", ""),
        ("A", ".."),
        ("A", "org"),
        ("A", "org..a"),
        ("A", "org.example/../a"),
        ("A", "org.example."),
    ] {
        let config = serde_json::json!({ "productName": name, "identifier": id });
        assert!(App::parse(&config.to_string()).is_err(), "{name:?} {id:?}");
    }
    assert!(App::parse(r#"{"productName": "A"}"#).is_err());
}

#[test]
fn macos_paths_follow_the_name_and_the_identifier() {
    let home = Path::new("/home-dir");
    let app = app();
    let mac = macos::MacOs;
    assert_eq!(
        mac.installed(&app, home),
        home.join("Applications/Sample.app")
    );
    assert_eq!(
        mac.data_dir(&app, home),
        home.join("Library/Application Support/org.example.sample")
    );
    for path in mac.other_data(&app, home) {
        assert!(path.starts_with(home.join("Library")), "{path:?}");
        let name = path.file_name().unwrap().to_string_lossy().into_owned();
        assert!(name.starts_with("org.example.sample"), "{name}");
    }
    assert_eq!(
        mac.bundle(&app, Path::new("/t")),
        Path::new("/t/release/bundle/macos/Sample.app")
    );
}

#[test]
fn other_systems_say_not_supported_yet() {
    for os in ["windows", "linux"] {
        let error = platform_for(os).err().unwrap();
        assert!(
            error.contains(os) && error.contains("not supported"),
            "{error}"
        );
    }
    assert!(platform_for("macos").is_ok());
}

#[test]
fn options_belong_to_their_command() {
    assert!(options("install", &["--no-build"]).unwrap().no_build);
    let o = options("uninstall", &["--purge", "--home", "/x"]).unwrap();
    assert!(o.purge && o.home == Some("/x".into()));
    assert!(options("install", &["--purge"]).is_err());
    assert!(options("uninstall", &["--no-build"]).is_err());
    assert!(options("uninstall", &["--yes"]).is_err());
    assert!(options("uninstall", &["--home"]).is_err());
}

#[test]
fn a_new_copy_replaces_the_old_one() {
    let dir = tempfile::tempdir().unwrap();
    let bundle = dir.path().join("build/Sample.app");
    let to = dir.path().join("Applications/Sample.app");
    let version = || std::fs::read_to_string(to.join("Contents/version")).unwrap();
    let fake = Fake::default();

    bundle_at(&bundle, "org.example.sample", "1");
    replace(&fake, &bundle, &to).unwrap();
    assert_eq!(version(), "1");
    // The old copy goes away as a whole, with files the new one no longer has.
    std::fs::write(to.join("Contents/stale"), "").unwrap();
    bundle_at(&bundle, "org.example.sample", "2");
    replace(&fake, &bundle, &to).unwrap();
    assert_eq!(version(), "2");
    assert!(!to.join("Contents/stale").exists());

    // A failed copy leaves the old app and no leftovers.
    fake.copy_fails.set(true);
    assert!(replace(&fake, &bundle, &to).is_err());
    assert_eq!(version(), "2");
    let left = std::fs::read_dir(to.parent().unwrap()).unwrap().count();
    assert_eq!(left, 1);
}

#[cfg(unix)]
#[test]
fn an_old_copy_that_cannot_be_deleted_does_not_fail_the_install() {
    use std::os::unix::fs::PermissionsExt as _;
    let dir = tempfile::tempdir().unwrap();
    let (bundle, to) = (dir.path().join("build.app"), dir.path().join("Sample.app"));
    bundle_at(&bundle, "org.example.sample", "2");
    bundle_at(&to, "org.example.sample", "1");
    let mode = |path: &Path, mode| {
        std::fs::set_permissions(path, std::fs::Permissions::from_mode(mode)).unwrap();
    };
    mode(&to.join("Contents"), 0o500);
    let result = replace(&Fake::default(), &bundle, &to);
    // Root deletes it anyway.
    let old = sibling(&to, PREVIOUS).join("Contents");
    if old.exists() {
        mode(&old, 0o755);
    }
    result.unwrap();
    let version = std::fs::read_to_string(to.join("Contents/version")).unwrap();
    assert_eq!(version, "2");
}

#[test]
fn an_interrupted_replacement_brings_the_old_copy_back() {
    let dir = tempfile::tempdir().unwrap();
    let to = dir.path().join("Sample.app");
    bundle_at(
        &dir.path().join(".Sample.app.previous"),
        "org.example.sample",
        "1",
    );
    let fake = Fake::default();
    fake.copy_fails.set(true);
    assert!(replace(&fake, Path::new("/nonexistent"), &to).is_err());
    assert!(to.join("Contents/version").exists());
}

#[test]
fn a_foreign_or_running_app_is_left_alone() {
    let home = full_home();
    let (app, fake) = (app(), Fake::default());
    let installed = fake.installed(&app, home.path());
    fake.running.set(true);
    let mut answer = Answer(Some("Sample"), 0);
    let error = uninstall(&fake, &app, home.path(), true, &mut answer).unwrap_err();
    assert!(error.contains("running"), "{error}");
    fake.running.set(false);
    bundle_at(&installed, "org.example.other", "9");
    let error = uninstall(&fake, &app, home.path(), true, &mut answer).unwrap_err();
    assert!(error.contains("org.example.other"), "{error}");
    assert_eq!(answer.1, 0);
    assert!(installed.exists() && fake.data_dir(&app, home.path()).exists());
}

#[test]
fn uninstall_keeps_the_data() {
    let home = full_home();
    let (app, fake) = (app(), Fake::default());
    let mut nobody = Answer(None, 0);
    uninstall(&fake, &app, home.path(), false, &mut nobody).unwrap();
    assert!(!fake.installed(&app, home.path()).exists());
    assert!(
        fake.data_dir(&app, home.path())
            .join("sample.sqlite3")
            .exists()
    );
    assert!(
        fake.other_data(&app, home.path())
            .iter()
            .all(|p| p.exists())
    );
    // Again, with nothing installed.
    uninstall(&fake, &app, home.path(), false, &mut nobody).unwrap();
}

#[test]
fn purge_without_a_terminal_or_the_right_answer_deletes_nothing() {
    let home = full_home();
    let (app, fake) = (app(), Fake::default());
    for reply in [
        None,
        Some(""),
        Some("y"),
        Some("yes"),
        Some("sample"),
        Some("Sample!"),
    ] {
        let mut answer = Answer(reply, 0);
        let error = uninstall(&fake, &app, home.path(), true, &mut answer).unwrap_err();
        assert!(error.contains("nothing was deleted"), "{error}");
        assert_eq!(answer.1, usize::from(reply.is_some()));
        assert!(fake.installed(&app, home.path()).exists());
        assert!(
            fake.data_dir(&app, home.path())
                .join("sample.sqlite3")
                .exists()
        );
        assert!(
            fake.other_data(&app, home.path())
                .iter()
                .all(|p| p.exists())
        );
    }
}

#[test]
fn a_confirmed_purge_deletes_only_this_apps_paths() {
    let home = full_home();
    let (app, fake) = (app(), Fake::default());
    uninstall(
        &fake,
        &app,
        home.path(),
        true,
        &mut Answer(Some("Sample"), 0),
    )
    .unwrap();
    assert!(!fake.installed(&app, home.path()).exists());
    assert!(!fake.data_dir(&app, home.path()).exists());
    assert!(
        !fake
            .other_data(&app, home.path())
            .iter()
            .any(|p| p.exists())
    );
    assert!(neighbour(home.path()).exists());
    // Nothing left: no question, no terminal needed.
    uninstall(&fake, &app, home.path(), true, &mut Answer(None, 0)).unwrap();
}

#[test]
fn data_in_use_is_not_purged() {
    let home = full_home();
    let (app, fake) = (app(), Fake::default());
    let data = fake.data_dir(&app, home.path());
    let lock = File::open(data.join("sample.lock")).unwrap();
    lock.try_lock().unwrap();
    let mut answer = Answer(Some("Sample"), 0);
    let error = uninstall(&fake, &app, home.path(), true, &mut answer).unwrap_err();
    assert!(error.contains("in use"), "{error}");
    assert!(data.exists() && fake.installed(&app, home.path()).exists());
    drop(lock);
    assert!(!in_use(&data).unwrap());
}

/// A removal or an install that was cut short leaves hidden copies, never half an app.
#[test]
fn leftovers_of_an_interrupted_run_are_cleared() {
    let home = full_home();
    let (app, fake) = (app(), Fake::default());
    let installed = fake.installed(&app, home.path());
    let folder = installed.parent().unwrap();
    let leftovers = || {
        for suffix in [INSTALLING, PREVIOUS, REMOVING] {
            // Without Info.plist, as after a partial removal.
            std::fs::create_dir_all(sibling(&installed, suffix).join("Contents")).unwrap();
        }
    };
    let count = || std::fs::read_dir(folder).unwrap().count();
    leftovers();
    uninstall(&fake, &app, home.path(), false, &mut Answer(None, 0)).unwrap();
    assert_eq!(count(), 0);
    // Also when the app itself is already gone.
    leftovers();
    uninstall(&fake, &app, home.path(), false, &mut Answer(None, 0)).unwrap();
    assert_eq!(count(), 0);

    let bundle = home.path().join("build/Sample.app");
    bundle_at(&bundle, "org.example.sample", "1");
    bundle_at(&installed, "org.example.sample", "0");
    leftovers();
    replace(&fake, &bundle, &installed).unwrap();
    assert_eq!(count(), 1);
}

/// "Nothing to delete" must not mean "not allowed to look".
#[cfg(unix)]
#[test]
fn an_unreadable_folder_is_an_error() {
    use std::os::unix::fs::PermissionsExt as _;
    let home = full_home();
    let (app, fake) = (app(), Fake::default());
    let support = home.path().join("Library/Application Support");
    let mode = |path: &Path, mode| {
        std::fs::set_permissions(path, std::fs::Permissions::from_mode(mode)).unwrap();
    };
    mode(&support, 0o000);
    // Root may look everywhere.
    let blocked =
        support.join("x").symlink_metadata().unwrap_err().kind() == io::ErrorKind::PermissionDenied;
    let mut answer = Answer(Some("Sample"), 0);
    let result = uninstall(&fake, &app, home.path(), true, &mut answer);
    mode(&support, 0o755);
    if blocked {
        assert!(result.is_err() && answer.1 == 0);
        assert!(fake.installed(&app, home.path()).exists());
        let data = fake.data_dir(&app, home.path());
        mode(&data.join("sub"), 0o000);
        let text = described(&data, home.path());
        mode(&data.join("sub"), 0o755);
        assert!(text.contains("size unknown"), "{text}");
    }
}

#[test]
fn sizes_and_home_are_shown() {
    let home = tempfile::tempdir().unwrap();
    let dir = home.path().join("data");
    std::fs::create_dir_all(dir.join("sub")).unwrap();
    std::fs::write(dir.join("a"), vec![0; 1_500_000]).unwrap();
    std::fs::write(dir.join("sub/b"), vec![0; 500_000]).unwrap();
    let text = described(&dir, home.path());
    assert!(text.ends_with("data (2 files, 2.0 MB)"), "{text}");
    assert!(text.starts_with('~'), "{text}");
}

#[cfg(unix)]
#[test]
fn a_link_is_removed_but_not_its_target() {
    let dir = tempfile::tempdir().unwrap();
    let (target, link) = (dir.path().join("target"), dir.path().join("link"));
    std::fs::create_dir(&target).unwrap();
    std::fs::write(target.join("file"), "x").unwrap();
    std::os::unix::fs::symlink(&target, &link).unwrap();
    assert!(described(&link, dir.path()).contains("a link"));
    remove(&link).unwrap();
    assert!(!present(&link).unwrap() && target.join("file").exists());
}
