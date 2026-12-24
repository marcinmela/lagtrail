//! `mise.toml` repeats what other files decide (ADR 030); these tests keep the copies equal.

use crate::repo_root;

fn read(file: &str) -> String {
    std::fs::read_to_string(repo_root().join(file)).unwrap()
}

#[test]
fn node_is_the_version_ci_uses() {
    let ci = read(".github/workflows/ci.yml");
    let version = ci
        .lines()
        .find_map(|line| line.trim().strip_prefix("NODE_VERSION: "))
        .unwrap()
        .trim_matches('\'');
    assert!(read("mise.toml").contains(&format!("\nnode = \"{version}\"\n")));
}

#[test]
fn rust_is_pinned_only_by_rustup() {
    assert!(
        !read("mise.toml")
            .lines()
            .any(|line| line.starts_with("rust"))
    );
}

/// `mise run check` runs every check of the required CI jobs: each one-line `cargo`, `npm` and
/// `python3` step, except `npm ci`, which is `mise run setup`.
#[test]
fn check_runs_what_ci_runs() {
    let ci = read(".github/workflows/ci.yml");
    let (required, _) = ci.split_once("\n  coverage:").unwrap();
    let steps = format!("{required}\n{}", read(".github/workflows/privacy.yml"));
    let mise = read("mise.toml");
    let (_, check) = mise.split_once("\n[tasks.check]\n").unwrap();
    let check = check.split("\n[tasks").next().unwrap();
    let mut seen = 0;
    for line in steps.lines() {
        let line = line.trim().trim_start_matches("- ");
        let Some(command) = line.strip_prefix("run: ") else {
            continue;
        };
        let wanted = ["cargo ", "npm ", "python3 "]
            .iter()
            .any(|tool| command.starts_with(tool));
        if !wanted || command == "npm ci" {
            continue;
        }
        // CI passes the commits to scan in variables.
        let command = command.split(" \"$").next().unwrap();
        assert!(check.contains(&format!("\"{command}")), "{command}");
        seen += 1;
    }
    assert!(seen >= 11, "only {seen} CI steps found");
}
