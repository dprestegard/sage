# Static server for development: like `python -m http.server`, but tells the browser
# not to cache, so edited ES modules are always fetched fresh.
#   python builds/opus-5-5-v5/tools/serve.py 8165
import functools
import http.server
import os
import sys


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8165
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    handler = functools.partial(NoCache, directory=root)
    http.server.ThreadingHTTPServer(('', port), handler).serve_forever()
