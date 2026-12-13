# shellcheck shell=bash
# icmp-ratelimit: the ISP hop limits the ICMP it sends itself (Time Exceeded, Destination
# Unreachable, echo replies), as most routers do. Traffic through it is untouched: a hop that
# "loses" probes while the path beyond it does not is not a real loss (DESIGN §8.4).
# Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the ISP rate-limits the ICMP it sends itself (traffic through it is fine)"

scenario_usage() {
  cat <<'EOF'
Usage: lab.sh apply icmp-ratelimit [--rate N] [--per second|minute] [--burst N]

  --rate N    ICMP messages the ISP sends per unit of time, per address family (default 1)
  --per UNIT  second (default) or minute. Traceroute paces each hop at one probe per second,
              so only a limit below that shows in a traceroute.
  --burst N   messages allowed back to back before the rate applies (default 2)

Counter: icmp_limited (on isp) counts the messages dropped by the limit.
EOF
}

scenario_apply() {
  local rate=1 burst=2 per=second
  while (($#)); do
    case $1 in
      --rate) rate=$(need_uint "$1" "${2-}" 1 100000) ;;
      --per)
        case ${2-} in
          second | minute) per=$2 ;;
          *) die "icmp-ratelimit: --per must be second or minute, got '${2-}'" ;;
        esac
        ;;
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
    icmp type { echo-reply, destination-unreachable, time-exceeded } limit rate over $rate/$per burst $burst packets counter name icmp_limited drop
    icmpv6 type { echo-reply, destination-unreachable, time-exceeded, packet-too-big } limit rate over $rate/$per burst $burst packets counter name icmp_limited drop
  }
}
EOF
}
