#!/usr/bin/env bash
# Runs the fault lab's integration tests (crates/mynetdiag-lab/tests/scenarios.rs) on Linux, as
# a user with passwordless sudo. Without arguments it fails unless every lab test ran and
# passed, so a test that silently stops running is noticed. Arguments go to the test binary
# (e.g. a test name filter); then the count is not checked.
#
# MYNETDIAG_LAB_KEEP=1 keeps the last test's lab for `sudo lab/lab.sh status`.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

sudo -n lab/lab.sh preflight
expected=$(grep -c '^#\[ignore = "needs the Linux fault lab' crates/mynetdiag-lab/tests/scenarios.rs)
log=$(mktemp)
trap 'rm -f "$log"' EXIT

cargo test -p mynetdiag-lab --locked --test scenarios -- --ignored --test-threads=1 "$@" 2>&1 |
  tee "$log"

if [[ $# -eq 0 ]]; then
  passed=$(sed -n 's/^test result: ok\. \([0-9]*\) passed.*/\1/p' "$log")
  if [[ $passed != "$expected" ]]; then
    echo "run-tests.sh: expected $expected lab tests to pass, ${passed:-none} did" >&2
    exit 1
  fi
  echo "run-tests.sh: all $expected lab tests passed"
fi
