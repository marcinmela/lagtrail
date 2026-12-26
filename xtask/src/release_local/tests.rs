use super::*;

const LOCK: &str = "version = 4\n\n[[package]]\nname = \"dep\"\nversion = \"0.1.0\"\n\
source = \"registry+https://example.com\"\n\n[[package]]\nname = \"own\"\nversion = \"0.1.0\"\n\
dependencies = [\n \"dep\",\n]\n";

fn v(text: &str) -> Version {
    Version::parse(text).unwrap()
}

/// A checkout with its own bare `origin`; nothing outside the temporary folder is used.
struct Repo {
    _dir: tempfile::TempDir,
    root: std::path::PathBuf,
}

impl Repo {
    fn new() -> Repo {
        let dir = tempfile::tempdir().unwrap();
        let (root, origin) = (dir.path().join("work"), dir.path().join("origin.git"));
        std::fs::create_dir_all(root.join("app/src-tauri")).unwrap();
        std::fs::create_dir_all(root.join("docs")).unwrap();
        std::fs::create_dir(&origin).unwrap();
        git(&origin, &["init", "--quiet", "--bare"]).unwrap();
        let repo = Repo { _dir: dir, root };
        repo.git(&["init", "--quiet", "-b", "main"]);
        for (key, value) in [
            ("user.name", "Example"),
            ("user.email", "1+example@users.noreply.github.com"),
            ("commit.gpgsign", "false"),
            ("tag.gpgsign", "false"),
            ("core.autocrlf", "false"),
            ("core.hooksPath", "no-hooks"),
        ] {
            repo.git(&["config", key, value]);
        }
        repo.write("Cargo.toml", "[workspace]\nmembers = []\n\n[workspace.package]\nversion = \"0.1.0\"\nedition = \"2024\"\n");
        repo.write("Cargo.lock", LOCK);
        repo.write(
            "package.json",
            "{\n  \"name\": \"own\",\n  \"version\": \"0.1.0\"\n}\n",
        );
        repo.write(
            "package-lock.json",
            "{\n  \"name\": \"own\",\n  \"version\": \"0.1.0\",\n  \"packages\": {\n    \"\": {\n      \"version\": \"0.1.0\"\n    },\n    \"node_modules/x\": {\n      \"version\": \"0.1.0\"\n    }\n  }\n}\n",
        );
        repo.write(
            "app/src-tauri/tauri.conf.json",
            "{\n  \"productName\": \"Sample\",\n  \"version\": \"0.1.0\"\n}\n",
        );
        repo.write(CHANGELOG, "# Changelog\n\n## [Unreleased]\n\n### A note\n");
        repo.git(&["add", "."]);
        repo.git(&["commit", "--quiet", "-m", "start"]);
        repo.git(&["remote", "add", "origin", origin.to_str().unwrap()]);
        repo.git(&["push", "--quiet", "origin", "main"]);
        repo
    }

    fn write(&self, file: &str, text: &str) {
        std::fs::write(self.root.join(file), text).unwrap();
    }

    fn git(&self, args: &[&str]) -> String {
        git(&self.root, args).unwrap()
    }

    fn prepare(&self, version: &str) -> Result<(), String> {
        prepare(&self.root, &v(version), "2026-12-24", false)
    }

    fn tag(&self, version: &str) -> Result<(), String> {
        tag(&self.root, &v(version), false)
    }

    /// What merging the pull request does: a squashed commit on origin's `main`.
    fn merge(&self, version: &str) {
        let branch = format!("release/v{version}");
        self.git(&["switch", "--quiet", "main"]);
        self.git(&["merge", "--quiet", "--squash", &branch]);
        self.git(&["commit", "--quiet", "-m", "Release (#1)"]);
        self.git(&["push", "--quiet", "origin", "main"]);
    }

    /// Branches, tags and the state of the tree, to show that nothing changed.
    fn state(&self) -> String {
        format!(
            "{}\n{}\n{}",
            self.git(&["show-ref"]),
            self.git(&["status", "--porcelain", "--branch"]),
            self.git(&["ls-remote", "origin"])
        )
    }
}

#[test]
fn a_release_goes_through_a_branch_and_a_tag_and_is_never_pushed() {
    let repo = Repo::new();
    let before = repo.git(&["ls-remote", "origin"]);
    repo.prepare("0.2.0-beta.1").unwrap();
    assert_eq!(
        repo.git(&["branch", "--show-current"]),
        "release/v0.2.0-beta.1"
    );
    assert_eq!(
        repo.git(&["log", "-1", "--format=%s"]),
        "Release 0.2.0-beta.1"
    );
    assert_eq!(repo.git(&["status", "--porcelain"]), "");
    assert_eq!(current_version(&repo.root).unwrap(), v("0.2.0-beta.1"));
    // The pipeline's own check agrees.
    assert!(
        check_version(&repo.root, "v0.2.0-beta.1")
            .unwrap()
            .prerelease
    );
    assert_eq!(
        read(&repo.root, CHANGELOG).unwrap(),
        "# Changelog\n\n## [Unreleased]\n\n## [0.2.0-beta.1] - 2026-12-24\n\n### A note\n"
    );
    // Someone else's packages keep their versions.
    let lock = read(&repo.root, CARGO_LOCK).unwrap();
    assert_eq!(lock.matches("version = \"0.1.0\"").count(), 1);
    let npm = read(&repo.root, "package-lock.json").unwrap();
    assert_eq!(npm.matches("\"0.1.0\"").count(), 1);

    // Not merged yet: no tag.
    let error = repo.tag("0.2.0-beta.1").unwrap_err();
    assert!(error.contains("not on origin/main"), "{error}");
    assert_eq!(repo.git(&["ls-remote", "origin"]), before);

    repo.merge("0.2.0-beta.1");
    let merged = repo.git(&["ls-remote", "origin"]);
    repo.tag("0.2.0-beta.1").unwrap();
    assert_eq!(
        repo.git(&["cat-file", "-t", "v0.2.0-beta.1"]),
        "tag",
        "annotated"
    );
    assert_eq!(
        repo.git(&["tag", "-l", "--format=%(contents:subject)"]),
        "Sample 0.2.0-beta.1"
    );
    assert_eq!(
        repo.git(&["rev-parse", "v0.2.0-beta.1^{commit}"]),
        repo.git(&["rev-parse", "main"])
    );
    assert_eq!(repo.git(&["ls-remote", "origin"]), merged);

    // The stable release after its beta.
    repo.prepare("0.2.0").unwrap();
}

#[test]
fn main_may_have_moved_on_after_the_merge() {
    let repo = Repo::new();
    repo.prepare("0.2.0").unwrap();
    repo.merge("0.2.0");
    let released = repo.git(&["rev-parse", "HEAD"]);
    repo.git(&["commit", "--quiet", "--allow-empty", "-m", "later"]);
    repo.git(&["push", "--quiet", "origin", "main"]);
    repo.git(&["switch", "--quiet", "--detach", &released]);
    repo.tag("0.2.0").unwrap();
    assert_eq!(repo.git(&["rev-parse", "v0.2.0^{commit}"]), released);
}

#[test]
fn the_first_release_may_keep_the_version() {
    let repo = Repo::new();
    repo.prepare("0.1.0").unwrap();
    assert_eq!(
        repo.git(&["show", "--name-only", "--format="]),
        CHANGELOG,
        "only the CHANGELOG changes"
    );
    repo.merge("0.1.0");
    // Prepared once is enough, before and after the tag.
    let error = repo.prepare("0.1.0").unwrap_err();
    assert!(error.contains("exists"), "{error}");
    repo.git(&["branch", "-D", "release/v0.1.0"]);
    let error = repo.prepare("0.1.0").unwrap_err();
    assert!(error.contains("release:tag 0.1.0"), "{error}");
}

#[test]
fn a_dry_run_changes_nothing() {
    let repo = Repo::new();
    let before = repo.state();
    prepare(&repo.root, &v("0.2.0"), "2026-12-24", true).unwrap();
    assert_eq!(repo.state(), before);
    repo.prepare("0.2.0").unwrap();
    repo.merge("0.2.0");
    let before = repo.state();
    tag(&repo.root, &v("0.2.0"), true).unwrap();
    assert_eq!(repo.state(), before);
}

#[test]
fn a_failed_commit_says_how_to_go_back() {
    let repo = Repo::new();
    let head = repo.git(&["rev-parse", "HEAD"]);
    // An unusable signing program makes `git commit` fail, after the files were written.
    repo.git(&["config", "commit.gpgsign", "true"]);
    repo.git(&["config", "gpg.program", "no-such-program"]);
    let error = repo.prepare("0.2.0").unwrap_err();
    let steps: Vec<&str> = error
        .lines()
        .filter_map(|line| line.strip_prefix("  git "))
        .collect();
    assert_eq!(steps.len(), 3, "{error}");
    for step in steps {
        repo.git(&step.split(' ').collect::<Vec<_>>());
    }
    assert_eq!(repo.git(&["status", "--porcelain"]), "");
    assert_eq!(repo.git(&["rev-parse", "HEAD"]), head);

    // When the branch cannot be made, nothing has changed and there is nothing to undo.
    repo.git(&["branch", "release"]);
    let error = repo.prepare("0.2.0").unwrap_err();
    assert!(!error.contains("To go back"), "{error}");
}

#[test]
fn a_dirty_tree_is_refused() {
    let repo = Repo::new();
    repo.write("untracked", "");
    for result in [repo.prepare("0.2.0"), repo.tag("0.1.0")] {
        let error = result.unwrap_err();
        assert!(
            error.contains("not clean") && error.contains("untracked"),
            "{error}"
        );
    }
}

#[test]
fn an_existing_tag_is_refused_here_and_on_origin() {
    let repo = Repo::new();
    repo.git(&["tag", "v0.2.0"]);
    let error = repo.prepare("0.2.0").unwrap_err();
    assert!(error.contains("tag v0.2.0 already exists"), "{error}");
    repo.git(&["push", "--quiet", "origin", "v0.2.0"]);
    repo.git(&["tag", "-d", "v0.2.0"]);
    for result in [repo.prepare("0.2.0"), repo.tag("0.2.0")] {
        let error = result.unwrap_err();
        assert!(error.contains("already exists on origin"), "{error}");
    }
}

#[test]
fn a_release_starts_from_the_newest_main() {
    let repo = Repo::new();
    repo.git(&["switch", "--quiet", "-c", "topic"]);
    repo.git(&["commit", "--quiet", "--allow-empty", "-m", "topic"]);
    let error = repo.prepare("0.2.0").unwrap_err();
    assert!(error.contains("newest main"), "{error}");
}

#[test]
fn a_lower_version_or_a_missing_entry_is_refused() {
    let repo = Repo::new();
    for low in ["0.0.9", "0.1.0-beta.1"] {
        let error = repo.prepare(low).unwrap_err();
        assert!(error.contains("lower than"), "{error}");
    }
    let error = repo.tag("0.1.0").unwrap_err();
    assert!(error.contains("no entry for 0.1.0"), "{error}");
    let error = repo.tag("0.3.0").unwrap_err();
    assert!(error.contains("does not match"), "{error}");
}

#[test]
fn versions_that_disagree_are_named() {
    for (file, from) in [
        ("Cargo.lock", "name = \"own\"\nversion = \"0.1.0\""),
        ("package.json", "\"0.1.0\""),
        ("package-lock.json", "\"\": {\n      \"version\": \"0.1.0\""),
        ("app/src-tauri/tauri.conf.json", "\"0.1.0\""),
    ] {
        let repo = Repo::new();
        let text = read(&repo.root, file).unwrap();
        assert!(text.contains(from), "{file}");
        repo.write(
            file,
            &text.replacen(from, &from.replace("0.1.0", "0.1.1"), 1),
        );
        repo.git(&["commit", "--quiet", "-am", "drift"]);
        let error = repo.prepare("0.2.0").unwrap_err();
        assert!(
            error.contains("do not agree") && error.contains(file) && error.contains("0.1.1"),
            "{error}"
        );
    }
}

#[test]
fn a_personal_address_never_reaches_a_release() {
    let repo = Repo::new();
    repo.git(&["config", "user.email", "someone@example.com"]);
    let error = repo.prepare("0.2.0").unwrap_err();
    assert!(error.contains("noreply"), "{error}");
    assert!(!error.contains("someone"), "{error}");
    // The author can differ from the committer.
    repo.git(&["config", "user.email", "1+a@users.noreply.github.com"]);
    repo.git(&["config", "author.email", "someone@example.com"]);
    let error = repo.prepare("0.2.0").unwrap_err();
    assert!(error.contains("GIT_AUTHOR_IDENT"), "{error}");
    assert!(is_noreply("A <1+a@users.noreply.github.com> 1 +0000"));
    assert!(!is_noreply("A <a@users.noreply.github.com.example.com> 1"));
    assert!(!is_noreply("A <> 1 +0000"));
}

#[test]
fn only_the_pipelines_versions_are_accepted() {
    for good in ["1.2.3", "1.2.3-beta.1", "1.2.3-rc.2"] {
        assert!(parse_version(good).is_ok(), "{good}");
    }
    for bad in ["v1.2.3", "1.2", "1.2.3+build.1", "", "latest"] {
        assert!(parse_version(bad).is_err(), "{bad}");
    }
    let root = Path::new("/nonexistent");
    assert!(run("prepare", &[], root).is_err());
    assert!(run("prepare", &["1.2.3", "1.2.4"], root).is_err());
    assert!(run("tag", &["1.2.3", "--push"], root).is_err());
}

#[test]
fn an_empty_unreleased_section_is_noticed() {
    let text = "# C\n\n## [Unreleased]\n\n## [0.1.0] - 2026-01-01\n\n### Old\n";
    let entry = add_entry(text, &v("0.2.0"), "2026-12-24").unwrap();
    assert!(entry.empty && has_entry(&entry.text, &v("0.2.0")));
    assert!(!has_entry("## [0.2.0-beta.1] - x\n", &v("0.2.0")));
    assert!(add_entry("# C\n", &v("0.2.0"), "x").is_err());
    assert!(unreleased_is_empty(&entry.text));
}

#[test]
fn dates_are_right() {
    for (days, date) in [
        (0, "1970-01-01"),
        (58, "1970-02-28"),
        (59, "1970-03-01"),
        (11_016, "2000-02-29"),
        (20_454, "2026-01-01"),
        (20_818, "2026-12-31"),
        (21_244, "2028-03-01"),
    ] {
        assert_eq!(date_of(days), date);
    }
}

/// The real files, in memory: their layout is what the edits expect.
#[test]
fn the_repositorys_own_files_can_be_bumped() {
    let root = crate::repo_root();
    let current = current_version(&root).unwrap();
    let next = v(&format!("{}.0.0-beta.1", current.major + 1));
    let files = bumped(&root, &current, &next).unwrap();
    assert_eq!(files.len(), 5);
    let lock = &files.iter().find(|(f, _)| *f == CARGO_LOCK).unwrap().1;
    let own = lock_versions(lock);
    assert!(own.len() > 5 && own.iter().all(|(_, version)| *version == next.to_string()));
    add_entry(&read(&root, CHANGELOG).unwrap(), &next, "2026-12-24").unwrap();
}
