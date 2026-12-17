#!/usr/bin/env python3
"""A local speed-test server for the fault lab and development (S22, ADR 027).

Python standard library only, Linux (it reads TCP_INFO). One port serves:

- ndt7 (spec v0.11, cleartext WebSocket): ``GET /ndt/v7/download`` and ``/ndt/v7/upload`` with
  the ``net.measurementlab.ndt.v7`` subprotocol. The server sends (download) or reads (upload)
  binary messages for 10 s and, every 250 ms, a text measurement whose ``TCPInfo`` comes from the
  kernel's ``TCP_INFO`` of the connection: an independent reference for the client's own count.
- HTTP for the "own server" option: ``GET /download?bytes=N`` streams N bytes (default 1 GiB),
  ``POST /upload`` reads a chunked or sized body and answers with the byte count.

Nothing is logged but one line per test (path, bytes, seconds). Written for the lab, not for
the internet: no TLS, no limits on clients.

    python3 speedsrv.py --port 8080
"""

import argparse
import base64
import hashlib
import json
import os
import select
import socket
import socketserver
import struct
import sys
import time
from urllib.parse import parse_qs, urlsplit

GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
PROTOCOL = "net.measurementlab.ndt.v7"
TEST_SECONDS = 10.0
MEASURE_EVERY = 0.25
MESSAGE = os.urandom(1 << 16)


def tcp_info(sock):
    """The fields of Linux's struct tcp_info that ndt7 reports, or {} if unavailable."""
    try:
        raw = sock.getsockopt(socket.IPPROTO_TCP, socket.TCP_INFO, 232)
    except OSError:
        return {}
    if len(raw) < 216:
        return {}
    u32 = lambda off: struct.unpack_from("I", raw, off)[0]  # noqa: E731
    u64 = lambda off: struct.unpack_from("Q", raw, off)[0]  # noqa: E731
    return {
        "RTT": u32(68),
        "RTTVar": u32(72),
        "MinRTT": u32(148),
        "BytesAcked": u64(120),
        "BytesReceived": u64(128),
        "BytesSent": u64(200),
        "BytesRetrans": u64(208),
        "BusyTime": u64(168),
        "RWndLimited": u64(176),
        "SndBufLimited": u64(184),
    }


def measurement(sock, started, num_bytes, test):
    elapsed = int((time.monotonic() - started) * 1e6)
    info = tcp_info(sock)
    if info:
        info["ElapsedTime"] = elapsed
    return json.dumps(
        {
            "AppInfo": {"ElapsedTime": elapsed, "NumBytes": num_bytes},
            "Origin": "server",
            "Test": test,
            "TCPInfo": info,
        }
    ).encode()


def frame(opcode, payload):
    """An unmasked server frame."""
    head = bytes([0x80 | opcode])
    n = len(payload)
    if n < 126:
        head += bytes([n])
    elif n < 1 << 16:
        head += bytes([126]) + struct.pack(">H", n)
    else:
        head += bytes([127]) + struct.pack(">Q", n)
    return head + payload


class Frames:
    """Reads client frames, counting binary payload without keeping it."""

    def __init__(self, sock, pending=b""):
        self.sock = sock
        self.buf = bytearray(pending)

    def _need(self, n):
        while len(self.buf) < n:
            chunk = self.sock.recv(1 << 16)
            if not chunk:
                raise EOFError
            self.buf += chunk

    def next(self):
        """(opcode, payload length, payload or None for binary)."""
        self._need(2)
        b0, b1 = self.buf[0], self.buf[1]
        opcode, masked, n = b0 & 0x0F, b1 & 0x80, b1 & 0x7F
        at = 2
        if n == 126:
            self._need(4)
            n = struct.unpack_from(">H", self.buf, 2)[0]
            at = 4
        elif n == 127:
            self._need(10)
            n = struct.unpack_from(">Q", self.buf, 2)[0]
            at = 10
        mask = None
        if masked:
            self._need(at + 4)
            mask = bytes(self.buf[at : at + 4])
            at += 4
        del self.buf[:at]
        if opcode == 0x2 or opcode == 0x0:
            left = n
            while left:
                if not self.buf:
                    chunk = self.sock.recv(1 << 16)
                    if not chunk:
                        raise EOFError
                    self.buf += chunk
                take = min(left, len(self.buf))
                del self.buf[:take]
                left -= take
            return opcode, n, None
        self._need(n)
        payload = bytes(self.buf[:n])
        del self.buf[:n]
        if mask:
            payload = bytes(c ^ mask[i % 4] for i, c in enumerate(payload))
        return opcode, n, payload


class Handler(socketserver.BaseRequestHandler):
    def handle(self):
        sock = self.request
        sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        rest = b""
        # HTTP keeps the connection for further requests; ndt7 ends it.
        while rest is not None:
            rest = self.one(sock, rest)

    def one(self, sock, pending):
        """Serves one request; returns bytes read past it, or None to close."""
        head = pending
        while b"\r\n\r\n" not in head:
            chunk = sock.recv(4096)
            if not chunk:
                return None
            head += chunk
            if len(head) > 65536:
                return None
        head, rest = head.split(b"\r\n\r\n", 1)
        lines = head.decode("latin-1").split("\r\n")
        method, target = lines[0].split(" ")[:2]
        headers = {}
        for line in lines[1:]:
            if ":" in line:
                k, v = line.split(":", 1)
                headers[k.strip().lower()] = v.strip()
        path = urlsplit(target).path
        if path in ("/ndt/v7/download", "/ndt/v7/upload"):
            self.ndt7(sock, path, headers, rest)
            return None
        if method == "GET" and path == "/download":
            return self.http_download(sock, target, rest)
        if method == "POST" and path == "/upload":
            return self.http_upload(sock, headers, rest)
        sock.sendall(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n")
        return rest

    # --- ndt7 ---

    def ndt7(self, sock, path, headers, rest):
        key = headers.get("sec-websocket-key")
        protocols = [p.strip() for p in headers.get("sec-websocket-protocol", "").split(",")]
        if headers.get("upgrade", "").lower() != "websocket" or not key or PROTOCOL not in protocols:
            sock.sendall(b"HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n")
            return
        accept = base64.b64encode(hashlib.sha1((key + GUID).encode()).digest()).decode()
        sock.sendall(
            (
                "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                f"Sec-WebSocket-Accept: {accept}\r\nSec-WebSocket-Protocol: {PROTOCOL}\r\n\r\n"
            ).encode()
        )
        started = time.monotonic()
        if path.endswith("download"):
            moved = self.ndt7_download(sock, started)
        else:
            moved = self.ndt7_upload(sock, started, rest)
        print(f"ndt7 {path} {moved} bytes {time.monotonic() - started:.2f} s", flush=True)

    def ndt7_download(self, sock, started):
        message = frame(0x2, MESSAGE)
        sent = 0
        next_measure = started
        frames = Frames(sock)
        closing = False
        while time.monotonic() - started < TEST_SECONDS and not closing:
            now = time.monotonic()
            if now >= next_measure:
                sock.sendall(frame(0x1, measurement(sock, started, sent, "download")))
                next_measure = now + MEASURE_EVERY
            readable, _, _ = select.select([sock], [], [], 0)
            if readable:
                try:
                    opcode, _, _ = frames.next()
                    closing = opcode == 0x8
                except (EOFError, OSError):
                    return sent
                continue
            try:
                sock.sendall(message)
            except OSError:
                return sent
            sent += len(MESSAGE)
        try:
            sock.sendall(frame(0x1, measurement(sock, started, sent, "download")))
            sock.sendall(frame(0x8, struct.pack(">H", 1000)))
            # Wait briefly for the client's close.
            sock.settimeout(2)
            while not closing:
                opcode, _, _ = frames.next()
                closing = opcode == 0x8
        except (EOFError, OSError, socket.timeout):
            pass
        return sent

    def ndt7_upload(self, sock, started, rest):
        frames = Frames(sock, rest)
        received = 0
        next_measure = started
        while True:
            now = time.monotonic()
            if now - started >= TEST_SECONDS:
                break
            if now >= next_measure:
                sock.sendall(frame(0x1, measurement(sock, started, received, "upload")))
                next_measure = now + MEASURE_EVERY
            wait = max(0.0, min(next_measure, started + TEST_SECONDS) - time.monotonic())
            readable, _, _ = select.select([sock], [], [], wait)
            if not readable and not frames.buf:
                continue
            try:
                opcode, n, payload = frames.next()
            except (EOFError, OSError):
                return received
            if opcode in (0x0, 0x2):
                received += n
            elif opcode == 0x9:
                sock.sendall(frame(0xA, payload or b""))
            elif opcode == 0x8:
                try:
                    sock.sendall(frame(0x1, measurement(sock, started, received, "upload")))
                    sock.sendall(frame(0x8, struct.pack(">H", 1000)))
                except OSError:
                    pass
                return received
        try:
            sock.sendall(frame(0x1, measurement(sock, started, received, "upload")))
            sock.sendall(frame(0x8, struct.pack(">H", 1000)))
        except OSError:
            pass
        return received

    # --- HTTP ---

    def http_download(self, sock, target, rest):
        query = parse_qs(urlsplit(target).query)
        size = int(query.get("bytes", [str(1 << 30)])[0])
        sock.sendall(
            f"HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: {size}\r\n"
            "Connection: keep-alive\r\n\r\n".encode()
        )
        started = time.monotonic()
        left = size
        try:
            while left:
                chunk = MESSAGE if left >= len(MESSAGE) else MESSAGE[:left]
                sock.sendall(chunk)
                left -= len(chunk)
        except OSError:
            return None
        print(f"http /download {size - left} bytes {time.monotonic() - started:.2f} s", flush=True)
        return rest

    def http_upload(self, sock, headers, rest):
        buf = bytearray(rest)
        started = time.monotonic()

        def need(n):
            while len(buf) < n:
                chunk = sock.recv(1 << 16)
                if not chunk:
                    raise EOFError
                buf.extend(chunk)

        total = 0
        try:
            if headers.get("transfer-encoding", "").lower() == "chunked":
                while True:
                    while b"\r\n" not in buf:
                        need(len(buf) + 1)
                    line, _, tail = bytes(buf).partition(b"\r\n")
                    del buf[: len(line) + 2]
                    size = int(line.split(b";")[0], 16)
                    need(size + 2)
                    del buf[: size + 2]
                    total += size
                    if size == 0:
                        break
            else:
                size = int(headers.get("content-length", "0"))
                need(size)
                total = size
        except (EOFError, OSError, ValueError):
            return None
        body = json.dumps({"bytes": total}).encode()
        sock.sendall(
            f"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {len(body)}\r\n\r\n".encode()
            + body
        )
        return bytes(buf)


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--bind", default="0.0.0.0")
    args = parser.parse_args()
    with Server((args.bind, args.port), Handler) as server:
        print(f"speedsrv on {args.bind}:{args.port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            sys.exit(0)


if __name__ == "__main__":
    main()
