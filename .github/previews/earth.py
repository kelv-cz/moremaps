"""Make the one picture of the Earth that the 3D globe starts with.

Joins the regional Basic Map tiles of the live site, takes out lettering that
is too small to read on a whole globe, and writes earth-map-2048.webp and
earth-map-4096.webp (longitude/latitude, 2:1) to the repository root. Run the
workflow "Build picture previews" again if those tiles change.
"""
import io, json, os, sys, time, urllib.request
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

SEA = np.array([170, 211, 223])

def ice(rgb):
    """The same Greenland correction as rmBasicGlobeIceTile in globe.js."""
    size = rgb.shape[0]
    row = lambda lat: int((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * size)
    part = rgb[row(84):row(70), int((180 - 65) / 360 * size):int((180 - 10) / 360 * size)]
    r, g, b = (part[..., i].astype(np.float32) for i in range(3))
    tint = np.minimum(1, (g - b) / 33)
    pale = (r >= 185) & (g >= 201) & (b >= 166) & (g - r >= 2) & (g - b >= 4) & (np.abs(g - r - 16 * tint) <= 9) & (np.abs(g - 253 + 24 * tint) <= 18) & (g - b <= 45)
    white = np.minimum(255, g + 24 * tint)
    for i, value in enumerate((white, white, white - 2)): part[..., i][pale] = value[pale]

def land(size):
    """Where the country shapes of the map are, in the same Web Mercator square."""
    request = urllib.request.Request("https://www.moremaps.org/data/countries.js", headers={"User-Agent": "moremaps-previews"})
    text = urllib.request.urlopen(request, timeout=60).read().decode("utf-8")
    shapes = json.JSONDecoder().raw_decode(text[text.index("{"):])[0]["features"]
    mask = np.zeros((size, size), np.uint8)
    for shape in shapes:
        kind, places = shape["geometry"]["type"], shape["geometry"]["coordinates"]
        for polygon in [places] if kind == "Polygon" else places:
            rings = []
            for ring in polygon:
                at = np.array([point[:2] for point in ring], float); lat = np.radians(np.clip(at[:, 1], -85.05, 85.05))
                rings.append(np.stack([(at[:, 0] + 180) / 360 * size, (1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * size], axis=1).round().astype(np.int32))
            x0, y0 = np.min([r.min(axis=0) for r in rings], axis=0); x1, y1 = np.max([r.max(axis=0) for r in rings], axis=0)
            one = np.zeros((y1 - y0 + 1, x1 - x0 + 1), np.uint8); cv2.fillPoly(one, [r - [x0, y0] for r in rings], 1)
            view = mask[max(0, y0):y1 + 1, max(0, x0):x1 + 1]; view |= one[max(0, -y0):, max(0, -x0):][:view.shape[0], :view.shape[1]]
    return mask > 0

def without_lettering(rgb, ground):
    """Letters, dots and thin lines are dark and narrow. Fill them, and the pale
    rim around them, with the colour of the nearest place that is not one."""
    out = rgb.copy(); size = rgb.shape[0]; step = 2048; edge = 64
    for top in range(0, size, step):
        for left in range(0, size, step):
            a, b, c, d = max(0, top - edge), min(size, top + step + edge), max(0, left - edge), min(size, left + step + edge)
            piece = rgb[a:b, c:d]; light = cv2.cvtColor(piece, cv2.COLOR_RGB2GRAY)
            closed = cv2.morphologyEx(light, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
            blue = piece[..., 2].astype(int) - piece[..., 0] > 25
            narrow = (closed.astype(int) - light > 12) & (~blue | (light < 172))
            letters = narrow.astype(np.uint8); shape = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
            opened = cv2.morphologyEx(light, cv2.MORPH_OPEN, shape(11))
            rim = (light.astype(int) - opened > 4) & (cv2.dilate(letters, shape(9)) > 0)
            # Clean sea stays sea, so a name on the coast does not move it.
            sea = (np.abs(piece.astype(int) - SEA).max(axis=2) <= 5)
            mask = ((cv2.dilate(letters, shape(3)) > 0) | rim) & ~sea
            if mask.any() and not mask.all():
                near = ndimage.distance_transform_edt(mask, return_distances=False, return_indices=True)
                filled = piece[near[0], near[1]]; dry = mask | sea
                if not dry.all():  # inside a country take the nearest land, not the sea
                    near = ndimage.distance_transform_edt(dry, return_distances=False, return_indices=True)
                    here = mask & ground[a:b, c:d]; filled[here] = piece[near[0], near[1]][here]
                piece = filled
            out[top:top + step, left:left + step] = piece[top - a:top - a + step, left - c:left - c + step]
    return out

def globe(rgb, width):
    """Web Mercator to longitude/latitude, averaging every source row it covers."""
    height, size = width // 2, rgb.shape[0]
    narrow = cv2.resize(rgb, (width, size), interpolation=cv2.INTER_AREA).astype(np.float64)
    total = np.concatenate([np.zeros((1, width, 3)), np.cumsum(narrow, axis=0)])
    lat = np.radians(np.clip(90 - np.arange(height + 1) * 180 / height, -85.0511, 85.0511))
    rows = np.clip((1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * size, 0, size)
    at = lambda y: total[np.floor(y).astype(int)] + (y % 1)[:, None, None] * narrow[np.minimum(np.floor(y).astype(int), size - 1)]
    a, b = rows[:-1], rows[1:]; flat = b - a < 1  # the caps beyond the tiles repeat their edge
    a = np.where(flat, np.clip((a + b) / 2 - .5, 0, size - 1), a); b = np.where(flat, a + 1, b)
    out = np.clip((at(b) - at(a)) / (b - a)[:, None, None] + .5, 0, 255).astype(np.uint8)
    # No tiles there: open sea around the North Pole, ice around the South Pole.
    out[:int(height * 4.95 / 180)] = np.median(out[int(height * 4.95 / 180) + 1], axis=0)
    south = int(height * 175.05 / 180) - 2; out[south:] = np.median(out[south - 1], axis=0)
    return out

if __name__ == "__main__":
    import cv2
    from scipy import ndimage
    whole = mosaic().copy(); ice(whole); clean = without_lettering(whole, land(whole.shape[0]))
    for width, quality in ((2048, 82), (4096, 80)):
        name = "earth-map-%d.webp" % width
        Image.fromarray(globe(clean, width)).save(name, quality=quality, method=6); print(name, os.path.getsize(name) // 1024, "kB")
    if len(sys.argv) > 1:  # pictures to look at: before and after
        g = land(whole.shape[0]); print('ground', g.mean(), g[2500:3200, 4100:5000].mean()); test = whole[2500:3200, 4100:5000].copy(); test[~g[2500:3200, 4100:5000]] //= 2; os.makedirs(sys.argv[1], exist_ok=True); Image.fromarray(test).save(sys.argv[1] + '/ground.jpg')
        os.makedirs(sys.argv[1], exist_ok=True)
        for name, x, y, w, h in (("europe", 4100, 2500, 900, 700), ("asia", 6100, 2900, 900, 700), ("islands", 6700, 3900, 900, 700)):
            both = np.concatenate([whole[y:y + h, x:x + w], clean[y:y + h, x:x + w]], axis=1); Image.fromarray(both).save("%s/%s.jpg" % (sys.argv[1], name), quality=85)
        Image.fromarray(globe(whole, 2048)).save("%s/raw-2048.webp" % sys.argv[1], quality=85)
