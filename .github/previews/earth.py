"""Make the one picture of the Earth that the 3D globe starts with.

Joins the regional Basic Map tiles of the live site, takes out lettering that
is too small to read on a whole globe, and writes earth-map-2048.webp and
earth-map-4096.webp (longitude/latitude, 2:1) to the repository root. Run the
workflow "Build picture previews" again if those tiles change.
"""
import io, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

ZOOM, N = 5, 32
TILES = "https://www.moremaps.org/tiles/osm-globe-mid-20261207/5/%d/%d.webp"

def tile(place):
    for attempt in range(4):
        try:
            request = urllib.request.Request(TILES % place, headers={"User-Agent": "moremaps-previews"})
            return place, Image.open(io.BytesIO(urllib.request.urlopen(request, timeout=40).read())).convert("RGB")
        except Exception as error:
            time.sleep(1 + attempt); last = error
    raise SystemExit("tile %d/%d: %s" % (*place, last))

def mosaic():
    if os.path.exists("/tmp/earth-mosaic.png"): return np.asarray(Image.open("/tmp/earth-mosaic.png").convert("RGB"))
    with ThreadPoolExecutor(8) as pool: tiles = dict(pool.map(tile, [(x, y) for x in range(N) for y in range(N)]))
    size = tiles[0, 0].width; print("tile", size, "tiles", len(tiles))
    whole = Image.new("RGB", (N * size, N * size))
    for (x, y), image in tiles.items(): whole.paste(image, (x * size, y * size))
    whole.save("/tmp/earth-mosaic.png"); return np.asarray(whole)

if __name__ == "__main__":
    mosaic()
