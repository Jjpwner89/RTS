#!/usr/bin/env python3
"""Serve the real campaign viewer and archive its rendered JPEG exports locally."""
import argparse, functools, http.server, re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int, default=8918)
parser.add_argument('--archive', type=Path, required=True)
args = parser.parse_args()
args.archive.mkdir(parents=True, exist_ok=True)
PREFIX = '/tools/wall-study/exports/'
NAME = re.compile(r'actual-walls-(?:(?:original|cleanup)-)?(11|29|73)-p[0-9]+-(0|15|30|60|90|120)\.jpg$')
class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def translate_path(self, path):
        if path.startswith(PREFIX) and NAME.fullmatch(path[len(PREFIX):]):
            return str(args.archive / path[len(PREFIX):])
        return super().translate_path(path)
    def send_head(self):
        for key in ('If-Modified-Since', 'If-None-Match'):
            if key in self.headers: del self.headers[key]
        return super().send_head()
    def do_POST(self):
        name = self.path[len(PREFIX):] if self.path.startswith(PREFIX) else ''
        size = int(self.headers.get('Content-Length', 0))
        origin = self.headers.get('Origin', '')
        if not NAME.fullmatch(name) or origin != 'http://' + self.headers.get('Host', '') or not 0 < size < 10000000 or self.headers.get('Content-Type') != 'image/jpeg':
            self.send_error(400); return
        data = self.rfile.read(size)
        if not data.startswith(b'\xff\xd8'):
            self.send_error(400); return
        (args.archive / name).write_bytes(data)
        self.send_response(201); self.end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1', args.port), functools.partial(Handler, directory=str(ROOT))).serve_forever()
