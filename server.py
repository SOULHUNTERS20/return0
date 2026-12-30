# Runs the site on this computer, at http://localhost:8000
# It tells the browser not to keep old copies, so a refresh always shows the newest files.

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


print("Open http://localhost:8000 (press Ctrl + C here to stop)", flush=True)
ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
