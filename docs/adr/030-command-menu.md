# ADR 030: mise as the command menu, local install and the local half of a release

- **Status:** accepted (2026-12-24). The owner accepted the proposal on 2026-12-18.
- **Relates to:** ADR 002 (tooling), ADR 007 (privacy guard), ADR 008 (protected `main`, allowed
  actions), ADR 019 (one app per database), ADR 028 (release pipeline), ADR 029 (name)

## Context

The project's commands are spread over npm scripts, `cargo`, `cargo xtask` and git settings, and
some steps are only prose: the privacy hook is turned on by hand, a local copy of the app is dragged
out of `target/`, and a release bumps the version in several files by hand. The owner wants one
simple way to build the project and to run commands such as install, uninstall and release.

## Decisions

### 1. `mise.toml` is a thin, optional menu

- [mise](https://mise.jdx.dev/) lists and runs the tasks (`mise tasks`, `mise run <task>`) and gives
  them the right Node. **Every task only calls npm, cargo, git or python3.** npm scripts and
  `cargo xtask` stay the source of truth, and everything works without mise.
- **Node** is pinned to the major version CI uses (`NODE_VERSION`).
- **Rust is not in `mise.toml`.** `rust-toolchain.toml` stays its only pin.
- **Python is not pinned.** The privacy guard needs any Python 3.9 or newer and no packages, and its
  hook runs outside mise anyway; the lab runs only in Linux CI.
- `mise run check` runs the checks of the required CI jobs. The list is a copy, so tests in `xtask`
  (`menu.rs`) fail when it, or the Node version, differs from the workflows.
- **CI does not use mise.** `jdx/mise-action` would be one more third-party action to allow and pin
  (ADR 008), and the workflows gain nothing from it.
- _Rejected:_ `make` or `just` (a menu, but no Node version), and npm scripts for everything (they
  need `npm ci` first, and are a poor place for logic).

### 2. `cargo xtask install` and `uninstall`

- `install` builds the app bundle and copies it to **`~/Applications`** on macOS: no password, and
  apart from a copy that came from a `.dmg` in `/Applications`, which `uninstall` mentions but never
  touches. The build is ad-hoc signed like the release builds (ADR 028 §5).
- The copy is made next to the destination and then renamed, so a failed copy leaves the old app. A
  removal renames first, too. Hidden leftovers of a run that was cut short go with the next one.
- Both refuse when the app at that path has another identifier or is running.
- The product name and the identifier are read from `tauri.conf.json`, and refused if they could not
  be part of a path safely.
- What an operating system decides is behind the `Platform` trait (`xtask/src/install/`). Windows
  (S23) and Linux (S24) print "not supported yet" until they have an implementation.
- `--home <dir>` acts on another home folder, to try the commands without touching the real one.

### 3. `uninstall --purge` deletes data only after a typed answer

The database is the user's real measurement history and has no copy, so `--purge`:

- names the home folder and lists every path it will delete, with file counts and sizes, before
  anything happens. A path it is not allowed to look at is an error, never "nothing to delete". On macOS
  these are the data folder and what the system and the web view keep under the identifier (caches,
  preferences, logs, saved state, web storage);
- needs the product's name typed at a terminal. Without a terminal it refuses, and there is **no
  option to skip the question**;
- refuses while a running app holds the lock in the data folder (ADR 019). This also covers
  `npm run tauri dev`, which shares that folder;
- removes a link itself, never what it points to.

It leaves alone: folders chosen with `LAGTRAIL_DATA_DIR`, the folder of the app's former name
(ADR 029), and the permissions macOS remembers (`tccutil reset All <identifier>` clears those).

### 4. A release is prepared locally in two steps, and never pushed

`main` takes changes only through pull requests, squashed (ADR 008), so the tag must name a commit
that does not exist until the merge. Hence two commands:

1. `cargo xtask release prepare X.Y.Z` (`mise run release X.Y.Z`): from the newest `main`, a branch
   `release/vX.Y.Z` with one commit: the version in `Cargo.toml`, `package.json`, `tauri.conf.json`
   and both lock files, and a CHANGELOG heading that takes over the notes under `[Unreleased]`.
2. `cargo xtask release tag X.Y.Z` (`mise run release:tag X.Y.Z`): after the merge, the annotated
   tag, once the pipeline's own check (`release version`) passes for that commit.

- Both refuse on a dirty tree, on version fields that disagree, and when the tag exists here or on
  `origin` (asked with `git ls-remote`, so nothing is fetched). `prepare` also refuses a lower
  version; `tag` refuses a commit that is not on `origin/main`.
- Both have `--dry-run`, and both **print the push command instead of running it**: pushing the tag
  starts the pipeline, which is the owner's decision.
- Both refuse a git author or committer that is not a GitHub noreply address. An annotated tag
  publishes its author's e-mail. The pre-push guard checks that too (ADR 007), but only at the push
  and only in a clone where the hook is turned on; here the wrong address never gets into the tag.
- Any version the pipeline's tag filter takes is accepted, betas such as `1.2.3-beta.1` included.
- The lock files are edited as text, and only the project's own packages. This needs no network and
  no build; CI's `--locked` and `npm ci` would fail on a wrong edit.
- _Rejected:_ one command that guesses the step from the state of the repository (harder to predict
  than two names), and `cargo-release` or `release-please` (another tool or action for a few dozen
  lines of edits, and they expect to push).

## Consequences

- A new check in a required CI job must be added to `mise run check` too; a test says so.
- `mise install` is mise's own command (it installs Node). The app's is `mise run install`.
- The tasks have been run on macOS only. `mise run check` on Windows is to be tried in S23
  (mise runs tasks through `cmd` there, which treats quotes differently).
- S23 and S24 each add a `Platform` implementation: paths, the running-app check, and how the build
  is installed there.
- The CHANGELOG's session notes collect under `[Unreleased]`, and a release turns them into its
  entry. A pull request merged after the release branch was cut can still add notes there; `tag`
  then warns that the entry is incomplete.
