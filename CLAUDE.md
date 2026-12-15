# MyNetDiag: notes for AI assistants

- **Privacy first** ([ADR 007](docs/adr/007-privacy-guard.md)). This tool reads network
  identifiers, so real ones turn up while you work. Before every commit, push, pull request, issue
  or release, check that the content has:
  - no real IPv4/IPv6 addresses, gateways, MAC addresses, SSIDs, hostnames, ISP names or AS numbers.
    Use `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`, `2001:db8::/32`, AS 64496–64511,
    `00:00:5e:00:53:xx`, `example.com`, and the synthetic LAN placeholders in `.privacy-allowlist`;
  - no usernames, home paths (`/Users/<name>`), personal e-mail addresses or secrets;
  - no captured real data (logs, `.pcap`, HAR files, databases). Fixtures are written by hand;
  - no screenshot you have not looked at, and every screenshot that is committed, used in docs or
    attached to a pull request, issue or release shows the UI in **English** (switch the language
    in Settings first; take it on a synthetic database);
  - no `Co-Authored-By: Claude` trailers.

  Commits use the GitHub noreply address; merge with `gh pr merge --author-email <noreply>`.

- If you find a real value, stop and tell the maintainer, then replace it with a placeholder. Never
  bypass the pre-push hook (`--no-verify`) or acknowledge a finding (`PRIVACY_ACK=1`) on your own.
- One-time setup per clone: `git config core.hooksPath .githooks`. Dry-run the whole history:
  `python3 tools/privacy-guard/privacy_guard.py scan-repo . --all`.
- Every session ends with a note in `docs/CHANGELOG.md`, and every non-trivial decision is recorded
  in `docs/adr/`.
