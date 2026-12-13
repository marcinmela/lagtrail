# shellcheck shell=bash
# mtu-blackhole: the access link (router <-> ISP) has a smaller MTU, and the ICMP that would
# tell the endpoints ("fragmentation needed", IPv6 "packet too big") is dropped: a path MTU
# discovery black hole. Small packets work, full-size ones vanish. Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="smaller MTU on the router-ISP link, 'fragmentation needed' dropped (PMTUD black hole)"

scenario_usage() {
  cat <<'EOF'
Usage: lab.sh apply mtu-blackhole [--mtu N] [--allow-icmp]

  --mtu N         MTU of the router-ISP link, 1280-1499 (default 1280; IPv6 needs >= 1280)
  --allow-icmp    keep "fragmentation needed" (a control: path MTU discovery then works)

Both ends of the link get the MTU. Without --allow-icmp the router and the ISP drop the
"fragmentation needed" / "packet too big" messages they generate; counter frag_needed_dropped
(on router and on isp).
EOF
}

scenario_apply() {
  local mtu=1280 allow_icmp=0
  while (($#)); do
    case $1 in
      --mtu)
        mtu=$(need_uint "$1" "${2-}" 1280 1499)
        shift 2
        ;;
      --allow-icmp)
        allow_icmp=1
        shift
        ;;
      *) die "mtu-blackhole: unknown option '$1' (lab.sh usage mtu-blackhole)" ;;
    esac
  done
  ns router ip link set wan0 mtu "$mtu"
  ns isp ip link set cpe0 mtu "$mtu"
  ((allow_icmp)) && return 0
  local node
  for node in router isp; do
    ns "$node" nft -f - <<'EOF'
table inet mnd_scen {
  counter frag_needed_dropped { }
  chain output {
    type filter hook output priority filter; policy accept;
    icmp type destination-unreachable icmp code frag-needed counter name frag_needed_dropped drop
    icmpv6 type packet-too-big counter name frag_needed_dropped drop
  }
}
EOF
  done
}
