from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
class AtlasHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if not Path("." + path).exists() and path.split("/")[1:2] in [["earth"],["cz"],["countries"],["eez"]]:
            if "." not in path.rsplit("/",1)[-1]: self.path="/index.html"
        return super().do_GET()
ThreadingHTTPServer(("127.0.0.1",8765),AtlasHandler).serve_forever()
