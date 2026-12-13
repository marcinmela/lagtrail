#!/usr/bin/env python3
"""Servers for the MyNetDiag fault lab (lab/README.md, ADR 012). Standard library only.

  inet    the internet's services (in mnd-inet):
            UDP and TCP echo on port 7, TCP 443 (accepts and closes), HTTP on port 80
            (/small, /big, POST /upload) on the web addresses, and DNS on the resolver addresses
  dns     a DNS server with the lab zone (the dns-intercept scenario's resolver on the router)
  portal  the captive portal's HTTP server (captive-portal scenario)

Every server binds its sockets, then creates the file given with --ready, then serves until it
is killed. Every client connection has a timeout, so a stuck client cannot pin a thread.
"""

import argparse
import http.server
import socket
import socketserver
import struct
import sys
import threading

WEB4 = "192.0.2.10"
WEB6 = "2001:db8:f::10"
RESOLVER4 = "192.0.2.53"
RESOLVER6 = "2001:db8:f::53"
PORTAL4 = "192.168.50.1"

PORTAL_HOST = "portal.lab.example"
PORTAL_URL = f"http://{PORTAL_HOST}/login"

SMALL_BODY = b"mynetdiag lab web server\n"
BIG_BODY_LEN = 256 * 1024
MAX_UPLOAD = 16 * 1024 * 1024
CLIENT_TIMEOUT_S = 10


def family(address):
    return socket.AF_INET6 if ":" in address else socket.AF_INET


# --- UDP echo ------------------------------------------------------------------------------


def udp_echo(address, port):
    sock = socket.socket(family(address), socket.SOCK_DGRAM)
    sock.bind((address, port))

    def serve():
        while True:
            data, peer = sock.recvfrom(65535)
            sock.sendto(data, peer)

    return serve


# --- TCP -----------------------------------------------------------------------------------


class EchoHandler(socketserver.BaseRequestHandler):
    def handle(self):
        self.request.settimeout(CLIENT_TIMEOUT_S)
        try:
            while data := self.request.recv(65535):
                self.request.sendall(data)
        except OSError:
            pass


class CloseHandler(socketserver.BaseRequestHandler):
    def handle(self):
        pass


def tcp_server(address, port, handler):
    class Server(socketserver.ThreadingTCPServer):
        address_family = family(address)
        allow_reuse_address = True
        daemon_threads = True

    return Server((address, port), handler).serve_forever


# --- HTTP ----------------------------------------------------------------------------------


class QuietHandler(http.server.BaseHTTPRequestHandler):
    timeout = CLIENT_TIMEOUT_S
    protocol_version = "HTTP/1.1"

    def log_message(self, format, *args):
        sys.stderr.write("%s %s\n" % (self.address_string(), format % args))

    def reply(self, status, body, headers=()):
        self.send_response(status)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        for name, value in headers:
            self.send_header(name, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)


class WebHandler(QuietHandler):
    def do_GET(self):
        if self.path == "/small":
            self.reply(200, SMALL_BODY)
        elif self.path == "/big":
            self.reply(200, b"x" * BIG_BODY_LEN)
        else:
            self.reply(404, b"not found\n")

    def do_POST(self):
        if self.path != "/upload":
            self.reply(404, b"not found\n")
            return
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 <= length <= MAX_UPLOAD:
            self.reply(413, b"too large\n")
            return
        remaining = length
        while remaining:
            chunk = self.rfile.read(min(remaining, 65536))
            if not chunk:
                return
            remaining -= len(chunk)
        self.reply(200, f"{length}\n".encode())


class PortalHandler(QuietHandler):
    """Answers every request for another site with a redirect to the login page."""

    def do_GET(self):
        host = self.headers.get("Host", "").split(":")[0].lower()
        if host == PORTAL_HOST:
            self.reply(200, b"captive portal: log in to continue\n")
        else:
            self.reply(302, b"", [("Location", PORTAL_URL)])

    do_HEAD = do_GET
    do_POST = do_GET


def http_server(address, port, handler):
    class Server(http.server.ThreadingHTTPServer):
        address_family = family(address)
        allow_reuse_address = True
        daemon_threads = True

        def server_bind(self):
            # HTTPServer.server_bind looks up the address's name; the lab has no DNS for it.
            socketserver.TCPServer.server_bind(self)
            self.server_name = address
            self.server_port = port

    return Server((address, port), handler).serve_forever


# --- DNS -----------------------------------------------------------------------------------

TYPE_A = 1
TYPE_AAAA = 28
CLASS_IN = 1
RCODE_NXDOMAIN = 3


def zone(identity):
    """The lab zone. `resolver.lab.example` names the server that answered (A record)."""
    return {
        "www.lab.example": {TYPE_A: [WEB4], TYPE_AAAA: [WEB6]},
        "resolver.lab.example": {TYPE_A: [identity]},
        PORTAL_HOST: {TYPE_A: [PORTAL4]},
    }


def parse_question(packet):
    """Returns (id, flags, name, qtype, qclass, end of question) or None."""
    if len(packet) < 12:
        return None
    qid, flags, qdcount = struct.unpack("!HHH", packet[:6])
    if flags & 0x8000 or qdcount != 1:
        return None
    labels, pos = [], 12
    while True:
        if pos >= len(packet):
            return None
        length = packet[pos]
        pos += 1
        if length == 0:
            break
        if length > 63 or pos + length > len(packet):
            return None
        labels.append(packet[pos : pos + length].decode("ascii", "replace").lower())
        pos += length
    if pos + 4 > len(packet):
        return None
    qtype, qclass = struct.unpack("!HH", packet[pos : pos + 4])
    return qid, flags, ".".join(labels), qtype, qclass, pos + 4


def dns_answer(packet, records):
    parsed = parse_question(packet)
    if parsed is None:
        return None
    qid, flags, name, qtype, qclass, end = parsed
    answers = []
    rcode = 0
    if name not in records:
        rcode = RCODE_NXDOMAIN
    elif qclass == CLASS_IN:
        for value in records[name].get(qtype, []):
            rdata = socket.inet_pton(family(value), value)
            answers.append(
                struct.pack("!HHHIH", 0xC00C, qtype, CLASS_IN, 60, len(rdata)) + rdata
            )
    # QR, AA and RA set; opcode and RD copied from the query.
    out_flags = 0x8000 | (flags & 0x7900) | 0x0400 | 0x0080 | rcode
    header = struct.pack("!HHHHHH", qid, out_flags, 1, len(answers), 0, 0)
    return header + packet[12:end] + b"".join(answers)


def dns_server(address, identity):
    sock = socket.socket(family(address), socket.SOCK_DGRAM)
    sock.bind((address, 53))
    records = zone(identity)

    def serve():
        while True:
            packet, peer = sock.recvfrom(4096)
            answer = dns_answer(packet, records)
            if answer is not None:
                sock.sendto(answer, peer)

    return serve


# --- main ----------------------------------------------------------------------------------


def run(servers, ready):
    """Starts every server (already bound) in a thread, then signals readiness."""
    for serve in servers:
        threading.Thread(target=serve, daemon=True).start()
    with open(ready, "w"):
        pass
    threading.Event().wait()


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("role", choices=["inet", "dns", "portal"])
    parser.add_argument("--listen", help="dns/portal: address to listen on")
    parser.add_argument("--port", type=int, default=8080, help="portal: port")
    parser.add_argument("--identity", help="dns: the address resolver.lab.example names")
    parser.add_argument("--ready", required=True, help="file to create once listening")
    args = parser.parse_args()

    servers = []
    if args.role == "inet":
        for web in (WEB4, WEB6):
            servers.append(udp_echo(web, 7))
            servers.append(tcp_server(web, 7, EchoHandler))
            servers.append(tcp_server(web, 443, CloseHandler))
            servers.append(http_server(web, 80, WebHandler))
        servers.append(dns_server(RESOLVER4, RESOLVER4))
        servers.append(dns_server(RESOLVER6, RESOLVER4))
        # For the diagnosis tests (S10): the resolver also accepts TCP 443, and the web server
        # also answers DNS, like the public resolvers the Quick scan probes.
        for resolver in (RESOLVER4, RESOLVER6):
            servers.append(tcp_server(resolver, 443, CloseHandler))
        servers.append(dns_server(WEB4, WEB4))
    elif args.role == "dns":
        servers.append(dns_server(args.listen, args.identity or args.listen))
    else:
        servers.append(http_server(args.listen, args.port, PortalHandler))
    run(servers, args.ready)


if __name__ == "__main__":
    main()
