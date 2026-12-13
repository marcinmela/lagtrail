# shellcheck shell=bash
# icmp-ratelimit: the ISP hop limits the ICMP it sends itself (Time Exceeded, Destination
# Unreachable, echo replies), as most routers do. Traffic through it is untouched: a hop that
# "loses" probes while the path beyond it does not is not a real loss (DESIGN §8.4).
# Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the ISP rate-limits the ICMP it sends itself (traffic through it is fine)"

scenario_usage() {
  cat <<'EOF'
Usage: lab.sh apply icmp-ratelimit [--rate N] [--burst N]

  --rate N    ICMP messages per second the ISP sends, per address family (default 1)
  --burst N   messages allowed back to back before the rate applies (default 2)

Counter: icmp_limited (on isp) counts the messages dropped by the limit.
EOF
}

scenario_apply() {
  local rate=1 burst=2
  while (($#)); do
    case $1 in
      --rate) rate=$(need_uint "$1" "${2-}" 1 100000) ;;
      --burst) burst=$(need_uint "$1" "${2-}" 1 100000) ;;
      *) die "icmp-ratelimit: unknown option '$1' (lab.sh usage icmp-ratelimit)" ;;
    esac
    shift 2
  done
  ns isp nft -f - <<EOF
table inet mnd_scen {
  counter icmp_limited { }
  chain output {
    type filter hook output priority filter; policy accept;
    icmp type { echo-reply, destination-unreachable, time-exceeded } limit rate over $rate/second burst $burst packets counter name icmp_limited drop
    icmpv6 type { echo-reply, destination-unreachable, time-exceeded, packet-too-big } limit rate over $rate/second burst $burst packets counter name icmp_limited drop
  }
}
EOF
}
