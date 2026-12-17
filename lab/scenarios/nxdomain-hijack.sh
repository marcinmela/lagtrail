# shellcheck shell=bash
# nxdomain-hijack: the computer's resolver answers names that do not exist with the address of
# a search or advertising page instead of NXDOMAIN (DESIGN §7 E6). The public resolver (the
# web server) stays honest. Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the computer's resolver rewrites NXDOMAIN to an address"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply nxdomain-hijack [--address A]

  --address A  the IPv4 address given for every nonexistent name (default 203.0.113.80)

Counter: dns_replaced (on inet).
USAGE
}

scenario_apply() {
  local address=203.0.113.80
  while [[ $# -gt 0 ]]; do
    case $1 in
    --address)
      address=${2:?--address needs an IPv4 address}
      [[ $address =~ ^[0-9]+(\.[0-9]+){3}$ ]] || die "--address needs an IPv4 address"
      shift 2
      ;;
    *) die "nxdomain-hijack: unknown option '$1'" ;;
    esac
  done
  replace_resolver --hijack "$address"
}
