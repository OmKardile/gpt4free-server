#!/usr/bin/env python3
"""
serve_web.py — combined static file server + reverse proxy for g4f Studio.

Serves the SPA from /home/z/my-project/web/ and proxies /v1/* requests to the
g4f API server at http://127.0.0.1:8080/v1/* on the same origin. This avoids
two classic problems when the SPA is accessed from outside the sandbox:

  1. `localhost:8080` from a remote browser does not reach the sandbox.
  2. CORS — proxying keeps everything same-origin.

Usage:
    python3 scripts/serve_web.py [--port 3000] [--bind 0.0.0.0] \\
        [--api http://127.0.0.1:8080/v1] [--web /home/z/my-project/web]
"""

from __future__ import annotations

import argparse
import http.server
import http.client
import os
import sys
import urllib.parse
import socketserver
from pathlib import Path

WEB_DIR_DEFAULT = Path("/home/z/my-project/web")
API_BASE_DEFAULT = "http://127.0.0.1:8080/v1"

# Files served directly by the static handler. Everything else falls through
# to the SPA shell (index.html) so client-side routing could work later if needed.
STATIC_EXTS = {
    ".html", ".css", ".js", ".json", ".svg", ".png", ".jpg", ".jpeg",
    ".gif", ".ico", ".webp", ".woff", ".woff2", ".ttf", ".map", ".txt",
    ".md", ".webmanifest",
}


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


class Handler(http.server.BaseHTTPRequestHandler):
    # Set by main() before server starts.
    web_dir: Path = WEB_DIR_DEFAULT
    api_base: str = API_BASE_DEFAULT  # e.g. http://127.0.0.1:8080/v1
    api_origin: str = "127.0.0.1:8080"  # host:port parsed from api_base

    # ----- logging -----
    def log_message(self, fmt, *args):
        sys.stderr.write("[%s] %s\n" % (self.address_string(), fmt % args))

    # ----- common -----
    def _proxy_to_api(self, sub_path: str):
        """Forward this request to the g4f API at <api_origin>/v1/<sub_path>.

        sub_path is the part of self.path AFTER `/v1/`. We strip the leading
        `/v1` prefix here so the upstream URL is the canonical g4f endpoint.
        """
        # Parse upstream URL
        parsed = urllib.parse.urlsplit(self.api_base)
        upstream_host = parsed.hostname or "127.0.0.1"
        upstream_port = parsed.port or (443 if parsed.scheme == "https" else 80)
        upstream_path = parsed.path.rstrip("/") + "/" + sub_path
        if self.path.split("?", 1)[1:2]:
            upstream_path += "?" + self.path.split("?", 1)[1]

        # Read request body
        content_length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(content_length) if content_length else b""

        # Hop-by-hop headers we should not forward
        hop_by_hop = {
            "connection", "keep-alive", "proxy-authenticate",
            "proxy-authorization", "te", "trailers",
            "transfer-encoding", "upgrade",
        }

        try:
            conn = http.client.HTTPConnection(upstream_host, upstream_port, timeout=120)
            headers = {
                k: v for k, v in self.headers.items()
                if k.lower() not in hop_by_hop and k.lower() != "host"
            }
            headers["Host"] = f"{upstream_host}:{upstream_port}"
            # Preserve original Origin so g4f's CORS layer echoes it back
            if "Origin" not in headers and "origin" not in {k.lower() for k in headers}:
                origin = self.headers.get("Origin")
                if origin:
                    headers["Origin"] = origin
            conn.request(self.command, upstream_path, body=body, headers=headers)
            resp = conn.getresponse()
        except (ConnectionError, socket_server_err := __import__("socket").error) as e:
            self._send_json_error(502, f"upstream g4f API unreachable: {e}")
            return
        except Exception as e:
            self._send_json_error(500, f"proxy error: {e}")
            return

        # Stream the upstream response back to the client
        self.send_response(resp.status, resp.reason)
        for k, v in resp.getheaders():
            if k.lower() in hop_by_hop:
                continue
            self.send_header(k, v)
        # Always allow any origin since we are same-origin from the SPA
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin", "*"))
        self.send_header("Access-Control-Allow-Credentials", "true")
        self.end_headers()

        try:
            # Stream in chunks so SSE streaming chat works
            while True:
                chunk = resp.read(8192)
                if not chunk:
                    break
                self.wfile.write(chunk)
                self.wfile.flush()
        finally:
            conn.close()

    def _send_json_error(self, status: int, msg: str):
        body = json_dumps({"error": {"message": msg, "type": "proxy_error"}}).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin", "*"))
        self.end_headers()
        self.wfile.write(body)

    # ----- OPTIONS preflight -----
    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin", "*"))
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Credentials", "true")
        self.end_headers()

    # ----- HTTP methods -----
    def do_GET(self):
        if self.path == "/v1" or self.path.startswith("/v1/"):
            sub = self.path[3:].lstrip("/")  # strip leading "/v1"
            self._proxy_to_api(sub)
            return
        self._serve_static()

    def do_POST(self):
        if self.path == "/v1" or self.path.startswith("/v1/"):
            sub = self.path[3:].lstrip("/")
            self._proxy_to_api(sub)
            return
        self.send_error(404, "Not Found")

    def do_PUT(self):
        self.do_POST()

    def do_DELETE(self):
        if self.path == "/v1" or self.path.startswith("/v1/"):
            sub = self.path[3:].lstrip("/")
            self._proxy_to_api(sub)
            return
        self.send_error(404, "Not Found")

    # ----- static serving -----
    def _serve_static(self):
        # Resolve path under web_dir, preventing directory traversal
        path = self.path.split("?", 1)[0]
        if path == "/" or path == "":
            path = "/index.html"
        # URL-decode
        path = urllib.parse.unquote(path)
        fs_path = (self.web_dir / path.lstrip("/")).resolve()
        try:
            fs_path.relative_to(self.web_dir.resolve())
        except ValueError:
            self.send_error(403, "Forbidden")
            return

        if fs_path.is_dir():
            fs_path = fs_path / "index.html"
        if not fs_path.exists() or not fs_path.is_file():
            # SPA fallback — serve index.html for unknown routes
            fs_path = self.web_dir / "index.html"
            if not fs_path.exists():
                self.send_error(404, "Not Found")
                return

        ext = fs_path.suffix.lower()
        ctype = MIME_TYPES.get(ext, "application/octet-stream")
        try:
            with open(fs_path, "rb") as f:
                content = f.read()
        except OSError as e:
            self.send_error(500, f"read error: {e}")
            return

        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(content)


MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css":  "text/css; charset=utf-8",
    ".js":   "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg":  "image/svg+xml",
    ".png":  "image/png",
    ".jpg":  "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif":  "image/gif",
    ".ico":  "image/x-icon",
    ".webp": "image/webp",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf":  "font/ttf",
    ".map":  "application/json",
    ".txt":  "text/plain; charset=utf-8",
    ".md":   "text/markdown; charset=utf-8",
    ".webmanifest": "application/manifest+json",
}


def json_dumps(obj):
    import json
    return json.dumps(obj)


def parse_args():
    p = argparse.ArgumentParser(description="g4f Studio static + API proxy server")
    p.add_argument("--port", type=int, default=3000)
    p.add_argument("--bind", default="0.0.0.0")
    p.add_argument("--api", default=API_BASE_DEFAULT,
                   help="g4f API base URL to proxy /v1/* to (default: http://127.0.0.1:8080/v1)")
    p.add_argument("--web", default=str(WEB_DIR_DEFAULT),
                   help="web root directory to serve")
    return p.parse_args()


def main():
    args = parse_args()
    web_dir = Path(args.web).resolve()
    if not web_dir.is_dir():
        print(f"error: web dir does not exist: {web_dir}", file=sys.stderr)
        sys.exit(1)

    Handler.web_dir = web_dir
    Handler.api_base = args.api
    parsed = urllib.parse.urlsplit(args.api)
    Handler.api_origin = f"{parsed.hostname or '127.0.0.1'}:{parsed.port or 80}"

    print(f"g4f Studio serving {web_dir} on http://{args.bind}:{args.port}")
    print(f"proxying /v1/* -> {args.api}")
    print("press Ctrl+C to stop")

    server = ThreadingHTTPServer((args.bind, args.port), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nshutting down...")
        server.shutdown()


if __name__ == "__main__":
    main()
