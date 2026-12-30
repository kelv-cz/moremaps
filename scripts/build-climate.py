"""Build the Climate Zones layer from the Köppen-Geiger maps of Beck et al. 2023 (CC BY 4.0).

  python scripts/build-climate.py DIR OUT     DIR holds the unpacked koppen_geiger_tif.zip

  world    below zoom 4.5  whole world in one file, large areas only
  level 1  zoom 4.5-6.5    squares of zoom 4
  level 2  from zoom 6.5   squares of zoom 6, all that the 1 km source holds
Every zone is blurred a little and the strongest one wins, which turns the steps
of the raster into curves. Files are delta coded GeoJSON, like Geology.
"""
import glob, gzip, json, math, os, sys, time, urllib.request
from multiprocessing import Pool
import numpy as np, rasterio, shapely
from rasterio.features import shapes, sieve
from scipy.ndimage import distance_transform_edt, gaussian_filter
from shapely.geometry import shape, box

NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
# level: zoom of the squares, source step (degrees), blur and smallest area (source cells), tolerance (degrees), scale
FINE = 1 / 120  # degrees
LEVELS = {1: (4, 2 * FINE, 1.5, 60, .03, 1000), 2: (6, FINE, .8, 14, .0075, 5000)}
WORLD = (.1, 1.1, 14, .13, 200)
OVERLAP = .002
REACH = {0: 15, 1: 36, 2: 36}  # cells a zone continues over places without data, before the coast cuts it

def polygons(g):
    if g.geom_type == "Polygon": return [] if g.is_empty else [g]
    return [q for p in getattr(g, "geoms", []) for q in polygons(p)]

def coarser(a, k):
    """Most common zone of each block of k x k cells; sea only where all is sea."""
    if k == 1: return a
    h, w = a.shape[0] // k, a.shape[1] // k; best = np.zeros((h, w), np.int32); out = np.zeros((h, w), np.uint8)
    for c in range(1, 31):
        n = (a[:h * k, :w * k] == c).reshape(h, k, w, k).sum((1, 3)); win = n > best; best[win] = n[win]; out[win] = c
    return out

def zones(a, blur, smallest, reach):
    """Zone of every half cell, continued a little into the sea."""
    if not a.any(): return None
    far, (i, j) = distance_transform_edt(a == 0, return_indices=True); full = np.where(far <= reach, a[i, j], 0)
    full = np.repeat(np.repeat(full, 2, 0), 2, 1); best = np.zeros(full.shape, np.float32); out = np.zeros(full.shape, np.uint8)
    for c in np.unique(full):
        s = gaussian_filter((full == c).astype(np.float32), blur * 2, truncate=3); win = s > best; best[win] = s[win]; out[win] = c
    return sieve(out, smallest * 4, connectivity=4)

def mosaic(labels, west, north, step, tolerance):
    """Clean polygons without gaps. Every border gets a point at every cell first."""
    keys, geoms = [], []
    for g, v in shapes(labels, connectivity=4): keys.append(int(v)); geoms.append(shape(g))
    geoms = shapely.transform(shapely.segmentize(np.array(geoms, dtype=object), 1.0), np.round)
    geoms = shapely.coverage_simplify(geoms, tolerance / step, simplify_boundary=False)
    return keys, shapely.transform(geoms, lambda c: np.stack([west + c[:, 0] * step, north - c[:, 1] * step], 1))

def write(path, keys, geoms, ground, scale, prefix):
    parts = []
    for k, g in zip(keys, geoms):
        if not k: continue
        for q in polygons(g if shapely.contains(ground, g) else shapely.intersection(shapely.make_valid(g), ground)): parts.append((k, q))
    features = []
    for k, q in sorted(parts, key=lambda p: -p[1].area):
        rings = []
        for ring in [q.exterior, *q.interiors]:
            c = np.round(np.asarray(ring.coords) * scale).astype(np.int64); c = c[np.concatenate([[True], np.any(np.diff(c, axis=0) != 0, axis=1)])]
            if len(c) >= 4: rings.append(np.diff(c, axis=0, prepend=np.zeros((1, 2), np.int64)).reshape(-1).tolist())
            elif ring is q.exterior: break
        if rings: features.append({"type": "Feature", "properties": {"id": f"{prefix}{len(features)}", "k": k}, "geometry": {"type": "Polygon", "coordinates": rings}})
    if not features: return 0, 0
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f: f.write(gzip.compress(json.dumps({"type": "FeatureCollection", "scale": scale, "features": features}, separators=(",", ":")).encode(), 9, mtime=0))
    return len(features), sum(len(r) // 2 for f in features for r in f["geometry"]["coordinates"])

def square(job):
    level, x, y = job; z, step, blur, smallest, tolerance, scale = LEVELS[level]; n = 2 ** z; start = time.time()
    lat = lambda v: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * v / n)))); size = 360 / n; reach = size * OVERLAP
    west, north, south = x * size - 180, lat(y), lat(y + 1); view = box(west - reach, lat(y + 1 + OVERLAP), west + size + reach, lat(y - OVERLAP))
    near = [LAND[i].intersection(view) for i in TREE.query(view, predicate="intersects")]
    if not near: return ""
    try:
        a = GRIDS[level]; pad = 40; left, right = math.floor((west + 180) / step) - pad, math.ceil((west + size + 180) / step) + pad
        top, bottom = max(0, math.floor((90 - north) / step) - pad), min(a.shape[0], math.ceil((90 - south) / step) + pad)
        labels = zones(np.take(a[top:bottom], range(left, right), axis=1, mode="wrap"), blur, smallest, REACH[level])
        if labels is None: return ""
        keys, geoms = mosaic(labels, left * step - 180, 90 - top * step, step / 2, tolerance)
        ground = shapely.union_all(near); shapely.prepare(ground); path = f"{OUT}/{level}/{x}-{y}.json.gz"
        f, v = write(path, keys, geoms, ground, scale, f"{level}-{x}-{y}-")
        return f"L{level} {x}/{y} features {f} vertices {v} {os.path.getsize(path) // 1024} kB {time.time() - start:.0f} s" if f else ""
    except Exception as error: return f"FAILED {level} {x}/{y} {error!r}"

def raster(folder):
    files = [p for p in glob.glob(folder + "/**/*.tif", recursive=True) if "1991_2020" in p and "conf" not in p]; print(files)
    path = max(files, key=os.path.getsize)
    with rasterio.open(path) as r: a = r.read(1); print(path, a.shape, r.transform, "zones", np.unique(a), flush=True)
    assert a.shape == (21600, 43200)
    return np.where(a > 30, 0, a).astype(np.uint8)

def build(fine, out):
    global LAND, TREE, GRIDS, OUT
    OUT = out; load = lambda name: json.load(urllib.request.urlopen(NE + name, timeout=120))["features"]
    LAND = [shapely.make_valid(q) for f in load("ne_10m_land.geojson") for q in polygons(shape(f["geometry"]))]; TREE = shapely.STRtree(LAND)
    GRIDS = {2: fine, 1: coarser(fine, 2)}
    towns = {}
    for f in load("ne_10m_populated_places_simple.geojson"):
        p = f["properties"]; lon, lat = f["geometry"]["coordinates"]; towns.setdefault(int(fine[min(21599, int((90 - lat) * 120)), min(43199, int((lon + 180) * 120))]), []).append((p["pop_max"], p["name"], p["adm0name"]))
    for k in sorted(towns): print("TOWNS", k, "; ".join(f"{n} ({c})" for _, n, c in sorted(towns[k], reverse=True)[:28]))
    step, blur, smallest, tolerance, scale = WORLD
    keys, geoms = mosaic(zones(coarser(fine, 12), blur, smallest, REACH[0]), -180, 90, step / 2, tolerance)
    ground = shapely.union_all([q.buffer(.02).simplify(.04) for q in LAND if q.area > .02]); shapely.prepare(ground)
    count, v = write(f"{OUT}/world.json.gz", keys, geoms, ground, scale, "0-"); print("world features", count, "vertices", v, os.path.getsize(f"{OUT}/world.json.gz") // 1024, "kB", flush=True)
    jobs = [(l, x, y) for l in LEVELS for x in range(2 ** LEVELS[l][0]) for y in range(2 ** LEVELS[l][0])]
    with Pool() as pool:
        for line in pool.imap_unordered(square, jobs, 4):
            if line: print(line, flush=True)
    levels = {str(l): sorted(f[:-8] for f in os.listdir(f"{OUT}/{l}")) for l in LEVELS}
    with open(f"{OUT}/index.json.gz", "wb") as f: f.write(gzip.compress(json.dumps(levels, separators=(",", ":")).encode(), 9, mtime=0))
    print("index", {l: len(t) for l, t in levels.items()})

if __name__ == "__main__": build(raster(sys.argv[1]), sys.argv[2])
