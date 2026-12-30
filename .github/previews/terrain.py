"""Make the pictures of the Terrain map that the 3D globe starts with.

Joins tiles/earth with the relief of tiles/earth_hs multiplied in, and writes
earth-terrain-2048.webp and earth-terrain-4096.webp (longitude/latitude, 2:1)
to the repository root. Run the workflow "Terrain picture" (branch
terrain-picture) again if those tiles change, and raise the ?v= in world.js.
"""
import io, os, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import cv2, numpy as np
from PIL import Image
import earth

ZOOM = 5; N = 2 ** ZOOM

def tile(kind, x, y, mode):
    for attempt in range(4):
        try:
            url = "https://www.moremaps.org/tiles/%s/%d/%d/%d.webp" % (kind, ZOOM, x, y)
            request = urllib.request.Request(url, headers={"User-Agent": "moremaps-previews"})
            return np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(request, timeout=40).read())).convert(mode)).astype(np.float32)
        except Exception as error:
            time.sleep(1 + attempt); last = error
    raise SystemExit("%s %d/%d: %s" % (kind, x, y, last))

def shaded(place):
    x, y = place
    colour, relief = tile("earth", x, y, "RGB"), tile("earth_hs", x, y, "RGBA")
    light = 1 - relief[..., 3:] / 255 * (1 - relief[..., :1] / 255)  # no data: no shade
    return x, y, (colour * light + .5).astype(np.uint8)

earth.cv2 = cv2
whole = np.zeros((N * 256, N * 256, 3), np.uint8)
with ThreadPoolExecutor(8) as pool:
    for x, y, part in pool.map(shaded, [(x, y) for x in range(N) for y in range(N)]):
        whole[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = part

def caps(picture):
    """No tiles beyond 85 degrees: carry the last row on and blur it towards the pole."""
    height, width = picture.shape[:2]; edge = int(height * 5.1 / 180) + 2
    for start, step in ((edge, -1), (height - 1 - edge, 1)):
        ring = picture[start].astype(np.float32)[None]
        for i in range(1, edge + 1):
            k = int(width * .5 * (i / edge) ** 2) | 1
            wide = np.concatenate([ring[:, -(k // 2):], ring, ring[:, :k // 2]], axis=1) if k > 1 else ring
            picture[start + step * i] = cv2.blur(wide, (k, 1))[0, k // 2:k // 2 + width] + .5 if k > 1 else ring[0]
    return picture

for width, quality in ((2048, 82), (4096, 80)):
    name = "earth-terrain-%d.webp" % width
    Image.fromarray(caps(earth.globe(whole, width))).save(name, quality=quality, method=6); print(name, os.path.getsize(name) // 1024, "kB")
