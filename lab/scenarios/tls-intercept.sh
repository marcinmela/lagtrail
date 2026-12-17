# shellcheck shell=bash
# tls-intercept: the router sends every HTTPS connection from the LAN to its own TLS server,
# with a certificate the computer does not trust, as a TLS-inspecting firewall does without its
# root installed (DESIGN §7 F5). Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the router intercepts HTTPS with a certificate the computer does not trust"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply tls-intercept

TCP 443 from the LAN (IPv4 and IPv6) is redirected to an HTTPS server on the router (port
8443) with a self-signed certificate made for this run. Counter: tls_redirected (on router).
USAGE
}

scenario_apply() {
  (($# == 0)) || die "tls-intercept: takes no options"
  local dir=$STATE_DIR/scenario-tls
  mkdir -p "$dir"
  (
    umask 077
    openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 \
      -subj "/CN=www.lab.example" -addext "subjectAltName=DNS:www.lab.example,IP:$WEB4" \
      -keyout "$dir/key.pem" -out "$dir/cert.pem" 2>/dev/null
  )
  local a
  for a in "$ROUTER_LAN4" "$ROUTER_LAN6"; do
    start_server router "scenario-https-${a//[.:]/-}" https --listen "$a" --port 8443 \
      --cert "$dir/cert.pem" --key "$dir/key.pem"
  done
  ns router nft -f - <<'NFT'
table inet mnd_scen {
  counter tls_redirected { }
  chain prerouting {
    type nat hook prerouting priority dstnat; policy accept;
    iifname "lan0" tcp dport 443 counter name tls_redirected redirect to :8443
  }
}
NFT
}
