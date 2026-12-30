"""Build the Physical layer from ETOPO 2022 bedrock heights in Web Mercator.

  python scripts/build-physical.py DIR OUT [ONLY]

DIR holds rasters made from the full height model (83866 x 83866, 478 m):
  p_full.tif  height band of every cell     p_half.tif  the same, cells of 2 x 2
  p_low.tif   mean height of 8 x 8 cells
  world    below zoom 4.5     level 1  zoom 4.5-6.5, squares of zoom 4
  level 2  zoom 6.5-7.5, squares of zoom 6    level 3  from zoom 7.5, squares of zoom 7
Bands 1-14 go from the deepest sea to the highest mountains, 15 is a lake.
Dry land below sea level counts as the lowest land. Under the ice of Greenland
and Antarctica the ground is drawn as it is, also below sea level.
"""
import gzip, importlib.util, json, math, os, sys, time, urllib.request
from multiprocessing import Pool
import warnings
import numpy as np, rasterio, shapely
from rasterio.features import rasterize, sieve
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter, zoom as resample
from shapely.geometry import box, shape

warnings.filterwarnings("ignore", category=rasterio.errors.NotGeoreferencedWarning)
spec = importlib.util.spec_from_file_location("zones", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build-climate.py"))
zones = importlib.util.module_from_spec(spec); sys.modules["zones"] = zones; spec.loader.exec_module(zones)

N, EDGES = 83866, np.array([-6000, -4000, -2000, -200, 0, 200, 500, 1000, 2000, 3000, 4000, 5000, 6000], np.float32)
OVERLAP, PAD = .002, 24
# level: zoom of the squares, source, cells of the full raster per cell, blur, smallest area (cells), tolerance (half cells), scale
LEVELS = {1: (4, "p_low.tif", 4, 1.0, 40, 2.2, 1000), 2: (6, "p_half.tif", 2, .9, 26, 2.4, 3000), 3: (7, "p_full.tif", 1, .9, 26, 2.4, 5000)}
WORLD = (8, 1.5, 45, 4, 300)

def mercator(c):
    lat = np.radians(np.clip(c[:, 1], -85.06, 85.06)); return np.stack([(c[:, 0] + 180) / 360 * N, (1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * N], 1)
def degrees(c):
    return np.stack([c[:, 0] / N * 360 - 180, np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * c[:, 1] / N))))], 1)

def outlines():
    global LAND, LAKES
    load = lambda name: json.load(urllib.request.urlopen(zones.NE + name, timeout=120))["features"]
    land = [q for f in load("ne_10m_land.geojson") for q in zones.polygons(shape(f["geometry"]))]
    ice = box(-75, 59.5, -10, 84)
    # Greenland and Antarctica keep their real ground.
    land = [q for q in land if q.bounds[3] > -60 and not (q.area > 300 and ice.contains(q.centroid))]
    lakes = [q for f in load("ne_10m_lakes.geojson") if "Caspian" not in str(f["properties"].get("name")) for q in zones.polygons(shape(f["geometry"]))]
    # A narrow belt along the coast stays with the height model, which knows the shore better.
    LAND = [q for q in shapely.buffer(shapely.make_valid(shapely.transform(np.array(land, dtype=object), mercator)), -4) if not q.is_empty and q.area > 4]
    LAND = [q for g in LAND for q in zones.polygons(g)]
    LAKES = list(shapely.make_valid(shapely.transform(np.array(lakes, dtype=object), mercator)))
    return shapely.STRtree(LAND), shapely.STRtree(LAKES)

def paint(a, left, top, k):
    """Correct dry land below sea level and add the lakes. k: full cells per cell."""
    view = box(left, top, left + a.shape[1] * k, top + a.shape[0] * k); at = rasterio.Affine(k, 0, left, 0, k, top)
    near = [LAND[i] for i in TREES[0].query(view, predicate="intersects")]
    if near and (a < 6).any():
        m = rasterize(near, a.shape, transform=at, dtype="uint8") == 1; a = np.where(m & (a < 6) & ~caspian(a.shape, left, top, k), 6, a).astype(np.uint8)
    near = [LAKES[i] for i in TREES[1].query(view, predicate="intersects")]
    if near: a = np.where(rasterize(near, a.shape, transform=at, dtype="uint8") == 1, 15, a).astype(np.uint8)
    return a

SEA = mercator(np.array([[46.0, 47.6], [55.5, 36.3]]))
def caspian(size, left, top, k):
    x, y = left + (np.arange(size[1]) + .5) * k, top + (np.arange(size[0]) + .5) * k
    return ((y > SEA[0, 1]) & (y < SEA[1, 1]))[:, None] & ((x > SEA[0, 0]) & (x < SEA[1, 0]))[None, :] & CASPIAN(size, left, top, k)
def CASPIAN(size, left, top, k):
    if BASIN is None: return np.zeros(size, bool)
    return rasterize([BASIN], size, transform=rasterio.Affine(k, 0, left, 0, k, top), dtype="uint8") == 1

def labels(level, left, top, width, height):
    """Bands of a window in cells of the level, repeated around the world."""
    _, name, k, *_ = LEVELS[level] if level else (0, "p_low.tif", 8); out = np.full((height, width), 2, np.uint8)
    with rasterio.open(f"{DIR}/{name}") as r:
        half = 2 if name == "p_low.tif" and k == 4 else 1; size = r.width * half; y0, y1 = max(0, top), min(size, top + height); x = left
        while x < left + width:
            u = x % size; w = min(size - u, left + width - x)
            if half == 1: part = r.read(1, window=Window(u, y0, w, y1 - y0))
            else:
                a, b, c, d = max(0, u // 2 - 3), min(r.width, (u + w) // 2 + 4), max(0, y0 // 2 - 3), min(r.height, y1 // 2 + 4)
                e = r.read(1, window=Window(a, c, b - a, d - c)).astype(np.float32); e = gaussian_filter(np.repeat(np.repeat(e, 2, 0), 2, 1), 1.1)
                part = np.digitize(e[y0 - 2 * c:y1 - 2 * c, u - 2 * a:u - 2 * a + w], EDGES).astype(np.uint8) + 1
            out[y0 - top:y1 - top, x - left:x - left + w] = part; x += w
    if left < 0 or left + width > size:  # overlays know only one world
        cut = np.arange(left, left + width) % size; order = np.argsort(cut, kind="stable")
        edges = np.flatnonzero(np.diff(cut) != 1) + 1; pieces = np.split(np.arange(width), edges)
        return np.concatenate([paint(out[:, p], int(cut[p[0]]) * k, top * k, k) for p in pieces], 1)
    return paint(out, left * k, top * k, k)

def cover(a, left, top, k, blur, smallest, tolerance):
    b = zones.zones(a, blur, smallest, 0)
    keys, geoms = zones.mosaic(b, 0, 0, 1, tolerance)  # half cells, y negative
    return keys, shapely.transform(np.array(geoms, dtype=object), lambda c: degrees(np.stack([left * k + c[:, 0] * k / 2, top * k - c[:, 1] * k / 2], 1)))

def square(job):
    level, x, y = job; z, _, k, blur, smallest, tolerance, scale = LEVELS[level]; start = time.time(); size = N / 2 ** z / k
    try:
        left, right = math.floor(x * size) - PAD, math.ceil((x + 1) * size) + PAD; top, bottom = math.floor(y * size) - PAD, math.ceil((y + 1) * size) + PAD
        keys, geoms = cover(labels(level, left, top, right - left, bottom - top), left, top, k, blur, smallest, tolerance)
        u = size * k; corners = degrees(np.array([[(x - OVERLAP) * u, (y + 1 + OVERLAP) * u], [(x + 1 + OVERLAP) * u, (y - OVERLAP) * u]]))
        view = box(corners[0, 0], max(corners[0, 1], -85.05), corners[1, 0], min(corners[1, 1], 85.05)); shapely.prepare(view); path = f"{OUT}/{level}/{x}-{y}.json.gz"
        f, v = zones.write(path, keys, geoms, view, scale, f"{level}-{x}-{y}-")
        return f"L{level} {x}/{y} features {f} vertices {v} {os.path.getsize(path) // 1024} kB {time.time() - start:.1f} s" if f else ""
    except Exception as error: return f"FAILED {level} {x}/{y} {error!r}"

def poles(path):
    """Mercator ends at 85 degrees. Continue the outermost areas to the poles."""
    d = json.loads(gzip.open(path).read()); s = d["scale"]; edge = 85.04 * s
    for f in d["features"]:
        rings = f["geometry"]["coordinates"]
        for n, r in enumerate(rings):
            c = np.cumsum(np.array(r).reshape(-1, 2), 0); c[:, 1] = np.where(c[:, 1] > edge, 89.99 * s, np.where(c[:, 1] < -edge, -89.99 * s, c[:, 1]))
            rings[n] = np.diff(c, axis=0, prepend=np.zeros((1, 2), np.int64)).reshape(-1).tolist()
    with open(path, "wb") as f: f.write(gzip.compress(json.dumps(d, separators=(",", ":")).encode(), 9, mtime=0))

def world():
    k, blur, smallest, tolerance, scale = WORLD
    with rasterio.open(f"{DIR}/p_low.tif") as r: e = r.read(1).astype(np.float32)
    n = e.shape[0] // 2 * 2; e = gaussian_filter(e[:n, :n].reshape(n // 2, 2, n // 2, 2).mean((1, 3)), 1.2); k = 16
    keys, geoms = cover(paint((np.digitize(e, EDGES) + 1).astype(np.uint8), 0, 0, k), 0, 0, k, blur, smallest, tolerance)
    view = box(-180, -85.05, 180, 85.05); f, v = zones.write(f"{OUT}/world.json.gz", keys, geoms, view, scale, "0-"); poles(f"{OUT}/world.json.gz")
    print("world features", f, "vertices", v, os.path.getsize(f"{OUT}/world.json.gz") // 1024, "kB", flush=True)

def main():
    global DIR, OUT, TREES, BASIN
    DIR, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); BASIN = None; TREES = outlines()
    load = json.load(urllib.request.urlopen(zones.NE + "ne_10m_lakes.geojson", timeout=120))["features"]
    BASIN = shapely.buffer(shapely.make_valid(shapely.transform(shapely.union_all([shape(f["geometry"]) for f in load if "Caspian" in str(f["properties"].get("name"))]), mercator)), 3)
    only = sys.argv[3].split() if len(sys.argv) > 3 else None
    if not os.environ.get("PART") and (not only or "world" in only): world()
    jobs = [tuple(map(int, t.split("/"))) for t in only if t != "world"] if only else [(l, x, y) for l in LEVELS for x in range(2 ** LEVELS[l][0]) for y in range(2 ** LEVELS[l][0])]
    if os.environ.get("PART"):
        p, q = map(int, os.environ["PART"].split("/")); jobs = jobs[p::q]
    with Pool() as pool:
        for line in pool.imap_unordered(square, jobs, 4):
            if line: print(line, flush=True)

def index(out):
    levels = {l: sorted(f[:-8] for f in os.listdir(f"{out}/{l}")) for l in "123"}
    with open(f"{out}/index.json.gz", "wb") as f: f.write(gzip.compress(json.dumps(levels, separators=(",", ":")).encode(), 9, mtime=0))
    print("index", {l: len(t) for l, t in levels.items()})

if __name__ == "__main__": index(sys.argv[2]) if sys.argv[1] == "index" else main()
