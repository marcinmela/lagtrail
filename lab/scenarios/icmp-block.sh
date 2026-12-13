# shellcheck shell=bash
# icmp-block: the ISP drops all ICMP: echo through it and to it, the errors it would send
# (Time Exceeded, Destination Unreachable) and those it forwards. TCP and UDP are untouched.
# Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the ISP drops all ICMP (echo and errors) through, to and from itself"

scenario_usage() {
  cat <<'EOF'
Usage: lab.sh apply icmp-block

Drops ICMP and ICMPv6 at the ISP in the forward, input and output paths. IPv6 neighbour
discovery stays allowed, so IPv6 keeps working. Counter: icmp_dropped (on isp).
EOF
}

scenario_apply() {
  (($# == 0)) || die "icmp-block: takes no options"
  local nd="icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert, nd-router-solicit, nd-router-advert } accept"
  ns isp nft -f - <<EOF
table inet mnd_scen {
  counter icmp_dropped { }
  chain forward {
    type filter hook forward priority filter; policy accept;
    meta l4proto { icmp, ipv6-icmp } counter name icmp_dropped drop
  }
  chain input {
    type filter hook input priority filter; policy accept;
    $nd
    meta l4proto { icmp, ipv6-icmp } counter name icmp_dropped drop
  }
  chain output {
    type filter hook output priority filter; policy accept;
    $nd
    meta l4proto { icmp, ipv6-icmp } counter name icmp_dropped drop
  }
}
EOF
}
