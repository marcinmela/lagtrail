//! The maintainer's local half of a release (ADR 030, docs/RELEASING.md "Every release"):
//!
//! - `release prepare <version>`: a branch from `main` with the new version in every manifest and
//!   lock file and a CHANGELOG entry, committed and ready for a pull request;
//! - `release tag <version>`: the annotated tag on the merged commit.
//!
//! Neither pushes: each prints the command for the maintainer. Building, signing and the draft
//! release are the pipeline's (ADR 028), started by the pushed tag.

use std::path::Path;
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

use semver::Version;
use serde_json::Value;

use crate::release::{cargo_version, check_version, json_version};

pub const USAGE: &str = "\
  cargo xtask release prepare <version> [--dry-run]
                                          Commit the version and the CHANGELOG entry on a branch
  cargo xtask release tag <version> [--dry-run]
                                          Tag the merged release commit. Neither command pushes
";

const REMOTE: &str = "origin";
const CHANGELOG: &str = "docs/CHANGELOG.md";
const UNRELEASED: &str = "## [Unreleased]";
const CARGO_TOML: &str = "Cargo.toml";
const CARGO_LOCK: &str = "Cargo.lock";
/// JSON files with the version, and how many times each repeats it: npm writes it twice in its lock
/// file.
const JSON_FILES: [(&str, usize); 3] = [
    ("package.json", 1),
    ("package-lock.json", 2),
    ("app/src-tauri/tauri.conf.json", 1),
];

/// `command` is `prepare` or `tag`.
pub fn run(command: &str, args: &[&str], root: &Path) -> Result<(), String> {
    if args.iter().any(|arg| matches!(*arg, "-h" | "--help")) {
        print!("{USAGE}");
        return Ok(());
    }
    let mut dry_run = false;
    let mut versions = Vec::new();
    for arg in args {
        match *arg {
            "--dry-run" => dry_run = true,
            other if other.starts_with('-') => return Err(format!("unknown option {other}")),
            other => versions.push(other),
        }
    }
    let [version] = versions.as_slice() else {
        return Err(format!(
            "release {command} needs one version, such as 1.2.3 or 1.2.3-beta.1"
        ));
    };
    let version = parse_version(version)?;
    match command {
        "prepare" => prepare(root, &version, &today(), dry_run),
        _ => tag(root, &version, dry_run),
    }
}

/// `1.2.3` or `1.2.3-beta.1`, the versions the release pipeline accepts as `v…` tags.
fn parse_version(text: &str) -> Result<Version, String> {
    let version = Version::parse(text).map_err(|e| {
        format!("{text:?} is not a version such as 1.2.3 or 1.2.3-beta.1 (without v): {e}")
    })?;
    if !version.build.is_empty() {
        return Err(format!("{text:?}: build metadata (+…) is not used"));
    }
    Ok(version)
}

fn prepare(root: &Path, version: &Version, date: &str, dry_run: bool) -> Result<(), String> {
    let branch = format!("release/v{version}");
    let remote = preflight(root, version)?;
    let head = git(root, &["rev-parse", "HEAD"])?;
    if remote.main.as_deref() != Some(head.as_str()) {
        return Err(format!(
            "a release starts from the newest main, and this checkout is elsewhere; run \
             `git fetch {REMOTE}` and `git switch --detach {REMOTE}/main`"
        ));
    }
    if remote.branch || has_ref(root, &format!("refs/heads/{branch}")) {
        return Err(format!("the branch {branch} already exists"));
    }

    let current = current_version(root)?;
    let changelog = read(root, CHANGELOG)?;
    if has_entry(&changelog, version) {
        return Err(format!(
            "{CHANGELOG} already has an entry for {version}; if its pull request is merged, go on \
             with `mise run release:tag {version}`"
        ));
    }
    // The same version is fine when it was never released: the first release may keep 0.1.0.
    if *version < current {
        return Err(format!("{version} is lower than the current {current}"));
    }

    let mut files = bumped(root, &current, version)?;
    let entry = add_entry(&changelog, version, date)?;
    files.push((CHANGELOG, entry.text));

    println!("Version {current} -> {version} on the branch {branch}:");
    for (file, _) in &files {
        println!("  {file}");
    }
    println!("CHANGELOG entry: ## [{version}] - {date}, with everything under [Unreleased]");
    if entry.empty {
        println!("Warning: there is nothing under [Unreleased]; write the entry before you push");
    }
    if dry_run {
        println!("Dry run: nothing was changed.");
        return Ok(());
    }

    git(root, &["switch", "--quiet", "-c", &branch])?;
    commit(root, version, &files).map_err(|e| {
        format!(
            "{e}\nTo go back, from the top folder of the repository:\n\n  \
             git restore --staged --worktree .\n  \
             git switch --detach {head}\n  \
             git branch -D {branch}"
        )
    })?;
    println!(
        "\nCommitted. Nothing was pushed. Look at it (git show), then push and open the pull \
         request:\n\n  \
         git push -u {REMOTE} {branch}\n  \
         gh pr create --base main --head {branch} --title \"Release {version}\" --body \"\"\n\n\
         After it is merged:\n\n  \
         git fetch {REMOTE} && git switch --detach {REMOTE}/main\n  \
         mise run release:tag {version}"
    );
    Ok(())
}

fn commit(root: &Path, version: &Version, files: &[(&'static str, String)]) -> Result<(), String> {
    let mut add = vec!["add", "--"];
    for (file, text) in files {
        std::fs::write(root.join(file), text).map_err(|e| format!("{file}: {e}"))?;
        add.push(file);
    }
    git(root, &add)?;
    let message = format!("Release {version}");
    git(root, &["commit", "--quiet", "-m", &message])?;
    Ok(())
}

fn tag(root: &Path, version: &Version, dry_run: bool) -> Result<(), String> {
    let name = format!("v{version}");
    let remote = preflight(root, version)?;
    // The pipeline's own check of the tag, before the tag exists.
    check_version(root, &name)?;
    let changelog = read(root, CHANGELOG)?;
    if !has_entry(&changelog, version) {
        return Err(format!(
            "{CHANGELOG} has no entry for {version}; start with `mise run release {version}`"
        ));
    }
    let main = remote
        .main
        .ok_or_else(|| format!("{REMOTE} has no branch main"))?;
    if !git_ok(root, &["merge-base", "--is-ancestor", "HEAD", &main]) {
        return Err(format!(
            "HEAD is not on {REMOTE}/main, and only merged commits are released; after the pull \
             request is merged, run `git fetch {REMOTE}` and `git switch --detach {REMOTE}/main`"
        ));
    }
    if !unreleased_is_empty(&changelog) {
        println!(
            "Warning: {CHANGELOG} has notes under [Unreleased], so this commit has changes that \
             the entry for {version} does not list"
        );
    }
    let config: Value = parse_json(root, "app/src-tauri/tauri.conf.json")?;
    let product = config
        .get("productName")
        .and_then(Value::as_str)
        .ok_or("tauri.conf.json has no productName")?;
    let message = format!("{product} {version}");
    let commit = git(root, &["log", "-1", "--format=%h %s"])?;
    println!("Tag {name} ({message}) on {commit}");
    if dry_run {
        println!("Dry run: no tag was created.");
        return Ok(());
    }
    git(root, &["tag", "-a", &name, "-m", &message, "HEAD"])?;
    println!(
        "\nTagged. Nothing was pushed. Pushing the tag starts the release pipeline, which ends \
         with a draft release:\n\n  \
         git push {REMOTE} {name}\n\n\
         To take the tag back before that: git tag -d {name}"
    );
    Ok(())
}

/// What [`REMOTE`] has now, asked directly so that nothing is fetched.
struct Remote {
    main: Option<String>,
    branch: bool,
}

/// What both commands need: a clean tree, a public-safe identity, manifests that agree, and no
/// such tag here or on the remote.
fn preflight(root: &Path, version: &Version) -> Result<Remote, String> {
    let changes = git(root, &["status", "--porcelain"])?;
    if !changes.is_empty() {
        return Err(format!(
            "the working tree is not clean; commit or remove these first:\n{changes}"
        ));
    }
    // A tag carries its author's e-mail. The pre-push guard checks it too (ADR 007), but only at the
    // push and only where the hook is turned on.
    for role in ["GIT_COMMITTER_IDENT", "GIT_AUTHOR_IDENT"] {
        if !is_noreply(&git(root, &["var", role])?) {
            return Err(format!(
                "git's e-mail ({role}) is not a GitHub noreply address, and it would be \
                 published with the release (ADR 007)"
            ));
        }
    }
    current_version(root)?;
    let tag = format!("refs/tags/v{version}");
    if has_ref(root, &tag) {
        return Err(format!("the tag v{version} already exists"));
    }
    let branch = format!("refs/heads/release/v{version}");
    let refs = git(
        root,
        &["ls-remote", REMOTE, "refs/heads/main", &tag, &branch],
    )?;
    let find = |name: &str| {
        refs.lines()
            .filter_map(|line| line.split_once('\t'))
            .find(|(_, found)| *found == name)
            .map(|(id, _)| id.to_owned())
    };
    if find(&tag).is_some() {
        return Err(format!("the tag v{version} already exists on {REMOTE}"));
    }
    Ok(Remote {
        main: find("refs/heads/main"),
        branch: find(&branch).is_some(),
    })
}

/// `Name <e-mail> time zone`, as `git var` prints it.
fn is_noreply(identity: &str) -> bool {
    identity
        .rsplit_once('<')
        .and_then(|(_, rest)| rest.split_once('>'))
        .and_then(|(email, _)| email.rsplit_once('@'))
        .is_some_and(|(user, domain)| {
            !user.is_empty() && domain.eq_ignore_ascii_case("users.noreply.github.com")
        })
}

/// The version every manifest and lock file agrees on.
fn current_version(root: &Path) -> Result<Version, String> {
    let mut found = vec![(
        CARGO_TOML.to_owned(),
        cargo_version(&read(root, CARGO_TOML)?),
    )];
    for (name, version) in lock_versions(&read(root, CARGO_LOCK)?) {
        found.push((format!("{CARGO_LOCK} ({name})"), Some(version)));
    }
    for (file, _) in JSON_FILES {
        for version in json_versions(&parse_json(root, file)?) {
            found.push((file.to_owned(), version));
        }
    }
    let first = found[0].1.clone();
    if first.is_none() || found.iter().any(|(_, version)| *version != first) {
        let mut lines: Vec<String> = found
            .iter()
            .map(|(place, version)| {
                format!("  {place}: {}", version.as_deref().unwrap_or("no version"))
            })
            .collect();
        lines.dedup();
        return Err(format!(
            "the version fields do not agree:\n{}",
            lines.join("\n")
        ));
    }
    parse_version(&first.expect("checked above"))
}

/// The top-level version, and npm's second copy in a lock file.
fn json_versions(value: &Value) -> Vec<Option<String>> {
    let mut found = vec![json_version(value)];
    if let Some(package) = value.pointer("/packages/") {
        found.push(json_version(package));
    }
    found
}

/// Every manifest and lock file with the new version. Files that already have it are left out.
fn bumped(
    root: &Path,
    from: &Version,
    to: &Version,
) -> Result<Vec<(&'static str, String)>, String> {
    if from == to {
        return Ok(Vec::new());
    }
    let (from, to) = (from.to_string(), to.to_string());
    let mut files = vec![
        (CARGO_TOML, bump_cargo_toml(&read(root, CARGO_TOML)?, &to)?),
        (
            CARGO_LOCK,
            bump_cargo_lock(&read(root, CARGO_LOCK)?, &from, &to),
        ),
    ];
    for (file, count) in JSON_FILES {
        let text =
            bump_json(&read(root, file)?, &from, &to, count).map_err(|e| format!("{file}: {e}"))?;
        files.push((file, text));
    }
    Ok(files)
}

fn bump_cargo_toml(text: &str, to: &str) -> Result<String, String> {
    let mut in_section = false;
    let mut done = false;
    let mut out = String::with_capacity(text.len());
    for line in text.split_inclusive('\n') {
        let trimmed = line.trim();
        if trimmed.starts_with('[') {
            in_section = trimmed == "[workspace.package]";
        }
        if in_section && !done && trimmed.starts_with("version") {
            out.push_str(&format!("version = \"{to}\"\n"));
            done = true;
        } else {
            out.push_str(line);
        }
    }
    if cargo_version(&out).as_deref() != Some(to) {
        return Err(format!("{CARGO_TOML}: cannot set the workspace version"));
    }
    Ok(out)
}

const LOCK_PACKAGE: &str = "[[package]]";

/// Name and version of the workspace's own packages: the ones without a `source`.
fn lock_versions(text: &str) -> Vec<(String, String)> {
    let value = |block: &str, key: &str| {
        block
            .lines()
            .find_map(|line| line.strip_prefix(&format!("{key} = \"")))
            .map(|rest| rest.trim_end().trim_end_matches('"').to_owned())
    };
    text.split(LOCK_PACKAGE)
        .skip(1)
        .filter(|block| is_own(block))
        .filter_map(|block| Some((value(block, "name")?, value(block, "version")?)))
        .collect()
}

fn is_own(block: &str) -> bool {
    !block.lines().any(|line| line.starts_with("source = "))
}

/// The edit `cargo check` would make: Cargo needs no network and no build for it.
fn bump_cargo_lock(text: &str, from: &str, to: &str) -> String {
    let (old, new) = (
        format!("\nversion = \"{from}\"\n"),
        format!("\nversion = \"{to}\"\n"),
    );
    let blocks: Vec<String> = text
        .split(LOCK_PACKAGE)
        .enumerate()
        .map(|(i, block)| {
            if i > 0 && is_own(block) {
                block.replacen(&old, &new, 1)
            } else {
                block.to_owned()
            }
        })
        .collect();
    blocks.join(LOCK_PACKAGE)
}

/// Edits the text, so the formatting stays, and then checks that only the version changed.
fn bump_json(text: &str, from: &str, to: &str, count: usize) -> Result<String, String> {
    let out = text.replacen(
        &format!("\"version\": \"{from}\""),
        &format!("\"version\": \"{to}\""),
        count,
    );
    let parse = |text: &str| serde_json::from_str::<Value>(text).map_err(|e| e.to_string());
    let mut expected = parse(text)?;
    let mut set = |pointer: &str| {
        if let Some(version) = expected.pointer_mut(pointer) {
            *version = Value::from(to);
        }
    };
    set("/version");
    set("/packages//version");
    if parse(&out)? != expected {
        return Err("the version is not where it is expected".into());
    }
    Ok(out)
}

struct Entry {
    text: String,
    empty: bool,
}

/// Puts the release's heading under `[Unreleased]`, so the notes collected there become its own.
fn add_entry(changelog: &str, version: &Version, date: &str) -> Result<Entry, String> {
    let heading = format!("{UNRELEASED}\n");
    let at = if changelog.starts_with(&heading) {
        0
    } else {
        changelog
            .find(&format!("\n{heading}"))
            .map(|i| i + 1)
            .ok_or_else(|| format!("{CHANGELOG} has no {UNRELEASED} heading"))?
    };
    let (before, after) = changelog.split_at(at + heading.len());
    Ok(Entry {
        text: format!("{before}\n## [{version}] - {date}\n{after}"),
        empty: unreleased_is_empty(changelog),
    })
}

fn has_entry(changelog: &str, version: &Version) -> bool {
    let heading = format!("## [{version}]");
    changelog.lines().any(|line| line.starts_with(&heading))
}

/// Whether nothing stands between `[Unreleased]` and the next release.
fn unreleased_is_empty(changelog: &str) -> bool {
    changelog
        .lines()
        .skip_while(|line| line.trim_end() != UNRELEASED)
        .skip(1)
        .find(|line| !line.trim().is_empty())
        .is_none_or(|line| line.starts_with("## "))
}

/// Today in UTC, as `YYYY-MM-DD`.
fn today() -> String {
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs());
    date_of(seconds / 86_400)
}

/// The date `days` after 1970-01-01.
fn date_of(mut days: u64) -> String {
    let leap = |y: u64| y.is_multiple_of(4) && (!y.is_multiple_of(100) || y.is_multiple_of(400));
    let mut year = 1970;
    while days >= 365 + u64::from(leap(year)) {
        days -= 365 + u64::from(leap(year));
        year += 1;
    }
    let february = 28 + u64::from(leap(year));
    let mut month = 1;
    for length in [31, february, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] {
        if days < length {
            break;
        }
        days -= length;
        month += 1;
    }
    format!("{year:04}-{month:02}-{:02}", days + 1)
}

fn read(root: &Path, file: &str) -> Result<String, String> {
    std::fs::read_to_string(root.join(file)).map_err(|e| format!("{file}: {e}"))
}

fn parse_json(root: &Path, file: &str) -> Result<Value, String> {
    serde_json::from_str(&read(root, file)?).map_err(|e| format!("{file}: {e}"))
}

/// Git in `root`, whatever repository the environment names (a git hook sets these variables).
fn git_command(root: &Path, args: &[&str]) -> Command {
    let mut command = Command::new("git");
    command.arg("-C").arg(root).args(args);
    for name in ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"] {
        command.env_remove(name);
    }
    command
}

fn git(root: &Path, args: &[&str]) -> Result<String, String> {
    let output = git_command(root, args)
        .output()
        .map_err(|e| format!("git: {e}"))?;
    if !output.status.success() {
        return Err(format!(
            "git {} failed: {}",
            args[0],
            String::from_utf8_lossy(&output.stderr).trim()
        ));
    }
    Ok(String::from_utf8_lossy(&output.stdout)
        .trim_end()
        .to_owned())
}

fn git_ok(root: &Path, args: &[&str]) -> bool {
    git(root, args).is_ok()
}

fn has_ref(root: &Path, name: &str) -> bool {
    git_ok(root, &["show-ref", "--verify", "--quiet", name])
}

#[cfg(test)]
mod tests;
