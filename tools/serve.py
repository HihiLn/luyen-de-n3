#!/usr/bin/env python3
"""Server tĩnh có hỗ trợ HTTP Range (để tua audio). Chạy: python3 tools/serve.py  → mở http://localhost:8765"""
import os, re, sys, http.server, socketserver
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def send_head(self):
        rng = self.headers.get('Range')
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path): return super().send_head()
        m = re.match(r'bytes=(\d*)-(\d*)', rng)
        size = os.path.getsize(path)
        start = int(m.group(1)) if m.group(1) else 0
        end = int(m.group(2)) if m.group(2) else size - 1
        end = min(end, size - 1)
        f = open(path, 'rb'); f.seek(start)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        self._remain = end - start + 1
        return f
    def copyfile(self, src, dst):
        n = getattr(self, '_remain', None)
        if n is None: return super().copyfile(src, dst)
        while n > 0:
            b = src.read(min(65536, n))
            if not b: break
            try: dst.write(b)
            except (BrokenPipeError, ConnectionResetError): break
            n -= len(b)
        self._remain = None
    def end_headers(self):
        self.send_header('Accept-Ranges', 'bytes'); super().end_headers()
    def log_message(self, *a): pass

class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
print(f'Mở trình duyệt: http://localhost:{PORT}')
S(('', PORT), H).serve_forever()
