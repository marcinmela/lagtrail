# ADR 008: Repository security settings

- **Status:** accepted (2026-12-12)
- **Relates to:** ADR 007 (privacy guard), `SECURITY.md`

## Context

The repository is public and has one maintainer. Most of its protection lives in GitHub settings,
not in files. Settings are invisible in a clone, and they are lost if the repository is ever
recreated. This ADR records what is configured and why, so it can be checked or set up again.

## Options

1. Block only force-pushes and deletion of `main`. The maintainer can still push directly, so a
   commit can reach `main` without CI or the privacy guard having run.
2. Require pull requests and green checks, with an owner bypass for emergencies. The rules hold
   until the bypass is used, and it is easy to use by habit.
3. Require pull requests and green checks with no bypass. This is the strictest option, and a
   hotfix waits for CI.

## Decision

Option 3, together with the scanning and Actions settings below.

**`main` (ruleset "Protect main", no bypass, not even for the owner):**

- It cannot be deleted or force-pushed.
- Every change goes through a pull request. No approving review is required, because there is a
  single maintainer, but open review threads must be resolved.
- Only squash merges are allowed, and history stays linear.
- These checks must pass, and they must come from GitHub Actions:
  - `Privacy guard (no private data in commits)`;
  - `Lint (rustfmt, clippy, ESLint, Prettier, i18n)`;
  - `Build and test (ubuntu-24.04)`, `Build and test (macos-latest)` and
    `Build and test (windows-latest)`.
- The pull request branch must be up to date with `main` (strict status checks), so the checks
  run on exactly what will land. This was added after two Dependabot pull requests each passed on
  their own but, merged one after the other, left an inconsistent `Cargo.lock` on `main`.

**Code and dependency scanning:**

- Dependabot alerts and security updates are on. Weekly version updates for Cargo, npm and
  Actions are configured in `.github/dependabot.yml`.
- CodeQL runs with the default setup (the detected languages, including Rust and Actions).
- Secret scanning and push protection are on. Turning on non-provider patterns and validity
  checks was accepted by the API, but both stayed disabled on this personal repository. They are
  likely part of GitHub Secret Protection.
- Private vulnerability reporting is on. `SECURITY.md` points reporters to it, so no e-mail
  address is published.

**GitHub Actions:**

- The workflow token is read-only and cannot approve pull requests.
- Only GitHub-owned actions are allowed, plus `dtolnay/rust-toolchain` and `Swatinem/rust-cache`.
- Every action is pinned to a full commit SHA, with the version in a comment.
- Workflows from forks wait for the maintainer's approval for every outside contributor, not only
  first-time ones.

**Repository features:**

- Wiki and Projects are off. A public wiki can be edited by anyone with an account.
- Branches are deleted after merge.

## Consequences

- A broken `main` is fixed by a pull request like any other change, so a fix waits for CI (about
  5 minutes). The owner cannot push past the rules. To change that, edit the ruleset in Settings →
  Rules.
- Adding a CI job does not make it required. Add its check name to the ruleset as well, and remove
  a check from the ruleset before renaming its job; otherwise every pull request waits forever.
- Dependabot commits pass the required privacy check:
  - their author is a `users.noreply.github.com` address;
  - the guard allows GitHub's support address, which is in their `Signed-off-by` trailer.

  The guard still scans the rest of each message, which holds the upstream release notes. A rare
  update whose notes contain an address can therefore fail the check. Ask Dependabot to recreate it
  (`@dependabot recreate`), or update by hand.

- Once one pull request is merged, the other open ones fall behind `main`. Update them ("Update
  branch" or a rebase) and wait for CI again. Dependabot rebases its own pull requests.
- In code scanning, new alerts open review threads on the pull request, and these block the merge
  until each alert is fixed or dismissed.
- `windows` follows the version Tauri uses, so that a single copy is built and the types match.
  Dependabot was told to ignore its 0.x updates (`@dependabot ignore this major version` on the
  0.101 pull request). Move it by hand together with Tauri, or undo the ignore with
  `@dependabot unignore windows`.
- A new third-party action fails until it is added to the allowed list in Settings → Actions.
- Dependabot cannot bump `dtolnay/rust-toolchain`, because it is pinned to a branch (`stable`), not
  a release. Move the SHA by hand now and then.
