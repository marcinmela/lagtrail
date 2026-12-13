# shellcheck shell=bash
# dns-intercept: the router answers every DNS query from the LAN itself, whichever server it
# was sent to (a transparent DNS proxy). Its answers look normal, but resolver.lab.example
# names the router instead of the resolver that was asked. Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the router redirects all IPv4 DNS from the LAN to its own resolver"

scenario_usage() {
  cat <<'EOF'
Usage: lab.sh apply dns-intercept

IPv4 UDP and TCP to port 53 from the LAN are redirected to a resolver on the router
(192.168.50.1), which serves the lab zone. IPv6 DNS is not intercepted.
Counter: dns_redirected (on router).
EOF
}

scenario_apply() {
  (($# == 0)) || die "dns-intercept: takes no options"
  start_server router scenario-dns dns --listen "$ROUTER_LAN4" --identity "$ROUTER_LAN4"
  ns router nft -f - <<'EOF'
table ip mnd_scen {
  counter dns_redirected { }
  chain prerouting {
    type nat hook prerouting priority dstnat; policy accept;
    iifname "lan0" meta l4proto { udp, tcp } th dport 53 counter name dns_redirected redirect to :53
  }
}
EOF
}
