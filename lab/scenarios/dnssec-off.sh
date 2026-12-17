# shellcheck shell=bash
# dnssec-off: the computer's resolver does not validate DNSSEC (DESIGN §7 E7): the lab's name
# with a broken signature resolves, and signed names come back without the AD bit. The public
# resolver (the web server) still validates. Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the computer's resolver does not validate DNSSEC"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply dnssec-off

Counter: dns_replaced (on inet).
USAGE
}

scenario_apply() {
  (($# == 0)) || die "dnssec-off: takes no options"
  replace_resolver --no-dnssec
}
