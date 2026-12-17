# shellcheck shell=bash
# dns-slow: the computer's resolver answers late (DESIGN §7 E3, E4): every answer after
# --delay, and a name asked for the first time (not in its cache) after --uncached-delay more.
# The public resolver (the web server) stays fast. Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the computer's resolver answers late, or slowly for names not in its cache"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply dns-slow [--delay MS] [--uncached-delay MS]

  --delay MS           delay of every answer (default 1500)
  --uncached-delay MS  extra delay the first time a name is asked (default 0)

Counter: dns_replaced (on inet).
USAGE
}

scenario_apply() {
  local delay=1500 uncached=0
  while [[ $# -gt 0 ]]; do
    case $1 in
    --delay)
      delay=$(need_uint --delay "${2-}" 0 20000)
      shift 2
      ;;
    --uncached-delay)
      uncached=$(need_uint --uncached-delay "${2-}" 0 20000)
      shift 2
      ;;
    *) die "dns-slow: unknown option '$1'" ;;
    esac
  done
  replace_resolver --delay "$delay" --uncached-delay "$uncached"
}
