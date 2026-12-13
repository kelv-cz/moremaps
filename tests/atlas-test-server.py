from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen, Request
from urllib.error import HTTPError, URLError
import shutil
import tempfile

# Repository does not contain all production atlas assets (e.g. data/flags.js).
# Serve the branch's files first and fetch only absent static data/assets from
# the existing public atlas. Never fall back for changed application JS or CSS.
PRODUCTION = "https://www.moremaps.org"
CACHE = Path(tempfile.mkdtemp(prefix="atlas-test-assets-"))
class AtlasHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if not Path("." + path).exists():
            if path.split("/")[1:2] in [["earth"],["cz"],["countries"],["eez"]] and "." not in path.rsplit("/",1)[-1]:
                self.path="/index.html"
            elif path.startswith(("/data/","/markers/","/tiles/","/images/","/img/")) and ".." not in path.split("/"):
                try:
                    dest = CACHE / path.lstrip("/")
                    if not dest.exists():
                        with urlopen(Request(PRODUCTION+path,headers={"User-Agent":"Moremaps regression test"}),timeout=30) as response:
                            content = response.read()
                        dest.parent.mkdir(parents=True,exist_ok=True)
                        dest.write_bytes(content)
                    self.send_response(200)
                    self.send_header("Content-Type",self.guess_type(str(dest)))
                    self.send_header("Content-Length",str(dest.stat().st_size))
                    self.end_headers()
                    with dest.open("rb") as stream: shutil.copyfileobj(stream,self.wfile)
                    return
                except (HTTPError,URLError,TimeoutError,OSError) as exc:
                    self.log_error("Production asset %s: %s",path,exc)
                    self.send_error(404)
                    return
        return super().do_GET()
ThreadingHTTPServer(("127.0.0.1",8765),AtlasHandler).serve_forever()
