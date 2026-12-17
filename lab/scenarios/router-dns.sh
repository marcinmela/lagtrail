# shellcheck shell=bash
# router-dns: the home router runs its own DNS resolver, which the computer does not use, and
# answers slowly (DESIGN §7 C7: the router's DNS against the public resolvers). Sourced by
# lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the router runs a slow DNS resolver of its own"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply router-dns [--delay MS]

  --delay MS  delay of every answer (default 300)
USAGE
}

scenario_apply() {
  local delay=300
  while [[ $# -gt 0 ]]; do
    case $1 in
    --delay)
      delay=$(need_uint --delay "${2-}" 0 20000)
      shift 2
      ;;
    *) die "router-dns: unknown option '$1'" ;;
    esac
  done
  start_server router scenario-dns dns --listen "$ROUTER_LAN4" --identity "$ROUTER_LAN4" \
    --delay "$delay"
}
