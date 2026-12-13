# shellcheck shell=bash
# captive-portal: until the computer logs in, the router lets only DNS through, answers every
# plain HTTP request with a redirect to its login page, resets other TCP connections and drops
# everything else. `lab.sh portal-login` lets the computer through. Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="a captive portal on the router: DNS only, HTTP redirected, the rest blocked"

scenario_usage() {
  cat <<'EOF'
Usage: lab.sh apply captive-portal       then, to log in: lab.sh portal-login

Before login, from the LAN: DNS (port 53) is forwarded; IPv4 HTTP (TCP 80) to any address is
answered by the router with "302 Found" to http://portal.lab.example/login; other TCP gets a
reset; anything else is dropped. Counter: portal_blocked (on router).
EOF
}

scenario_apply() {
  (($# == 0)) || die "captive-portal: takes no options"
  start_server router scenario-portal portal --listen 0.0.0.0 --port 8080
  ns router nft -f - <<'EOF'
table ip mnd_scen_portal_nat {
  set allowed { type ipv4_addr; }
  chain prerouting {
    type nat hook prerouting priority dstnat; policy accept;
    iifname "lan0" ip saddr != @allowed tcp dport 80 redirect to :8080
  }
}
table inet mnd_scen {
  set allowed4 { type ipv4_addr; }
  set allowed6 { type ipv6_addr; }
  counter portal_blocked { }
  chain forward {
    type filter hook forward priority filter; policy accept;
    iifname != "lan0" accept
    ip saddr @allowed4 accept
    ip6 saddr @allowed6 accept
    meta l4proto { udp, tcp } th dport 53 accept
    meta l4proto tcp counter name portal_blocked reject with tcp reset
    counter name portal_blocked drop
  }
}
EOF
}

portal_login() {
  need_root
  [[ $(cat "$STATE_DIR/scenario" 2>/dev/null) == captive-portal* ]] ||
    die "portal-login: the captive-portal scenario is not applied"
  ns router nft add element ip mnd_scen_portal_nat allowed "{ $HOST4 }"
  ns router nft add element inet mnd_scen allowed4 "{ $HOST4 }"
  ns router nft add element inet mnd_scen allowed6 "{ $HOST6 }"
  # Connections opened before the login keep their redirect; new ones go out directly.
  ns router conntrack -F >/dev/null 2>&1 || true
  echo "logged in"
}
