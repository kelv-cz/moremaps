"""Build the Geology layer from Macrostrat's vector map (CC BY 4.0).

  python scripts/build-geology.py fetch PART PARTS RAW      download source tiles
  python scripts/build-geology.py tiles PART PARTS RAW OUT  levels 1-3, by tile
  python scripts/build-geology.py world RAW OUT             level 0, one file

Macrostrat blends maps by scale. Its zoom 3 tiles hold the continental maps
(1:5-10 M), its zoom 6 tiles the national ones (about 1:0.5-1.5 M). One unit of
a zoom 6 tile is one pixel at zoom 10, so nothing finer is needed.

  level 0  below zoom 4.5  continental maps, whole world, large areas only
  level 1  zoom 4.5-6.5    continental maps, zoom 3 tiles
  level 2  zoom 6.5-8.5    national maps generalised, zoom 6 tiles
  level 3  from zoom 8.5   national maps, zoom 6 tiles
Files are GeoJSON with delta coded integer coordinates, like the other layers.
"""
import gzip, json, math, os, sys, time, urllib.request, urllib.error, collections
from concurrent.futures import ThreadPoolExecutor
import numpy as np, shapely, shapely.affinity
from shapely.geometry import shape, box, Polygon, MultiPolygon

HOST = "https://tiles.macrostrat.org/carto/%d/%d/%d.mvt"
LAND = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_land.geojson"
OVERLAP = .002  # share of a tile; neighbours overlap so that no gap shows

def fetch(z, x, y, raw, host=HOST):
    path = f"{raw}/{z}-{x}-{y}.mvt"
    if os.path.exists(path): return 0
    for attempt in range(3):
        try:
            request = urllib.request.Request(host % (z, x, y), headers={"User-Agent": "moremaps.org geology layer (one-time build)"})
            data = urllib.request.urlopen(request, timeout=90).read()
            if data[:2] == b"\x1f\x8b": data = gzip.decompress(data)
            open(path, "wb").write(data); return len(data)
        except Exception as error:
            last = error; time.sleep(2 + 4 * attempt)
    # Some tiles fail on the server. Their four children usually work.
    if z in (6, 7) and host == HOST: print(f'children of {z}/{x}/{y}: {last}', flush=True); return sum(fetch(z + 1, 2 * x + i, 2 * y + j, raw) for i in (0, 1) for j in (0, 1))
    if host == HOST: return fetch(z, x, y, raw, HOST.replace('/carto/', '/carto-slim/'))
    raise SystemExit(f"{z}/{x}/{y}: {last}")

def jobs(part, parts):
    all_tiles = [(3, x, y) for x in range(8) for y in range(8)] + [(6, x, y) for x in range(64) for y in range(64)]
    return [t for i, t in enumerate(all_tiles) if i % parts == part]

PERIODS = [("Quaternary", 2.58), ("Neogene", 23.04), ("Paleogene", 66), ("Cretaceous", 143.1), ("Jurassic", 201.4), ("Triassic", 251.902), ("Permian", 298.9),
           ("Carboniferous", 358.86), ("Devonian", 419.62), ("Silurian", 443.1), ("Ordovician", 486.85), ("Cambrian", 538.8), ("Proterozoic", 2500), ("Archean", 4600)]

def period(p):
    top, bottom = p.get("best_age_top"), p.get("best_age_bottom")
    if bottom is None: return ""
    middle = ((top or 0) + bottom) / 2
    return next((name for name, end in PERIODS if middle <= end), "Archean")

def read(z, x, y, raw):
    """Units of one tile in tile units (0-4096, y down), as (attributes, polygon)."""
    import mapbox_vector_tile
    path = f"{raw}/{z}-{x}-{y}.mvt"
    if not os.path.exists(path) and 6 <= z < 9:
        return [(p, shapely.affinity.translate(shapely.affinity.scale(g, .5, .5, origin=(0, 0)), i * 2048, j * 2048)) for i in (0, 1) for j in (0, 1) for p, g in read(z + 1, 2 * x + i, 2 * y + j, raw)]
    data = open(path, "rb").read() if os.path.exists(path) else b""
    if not data: return []
    layer = mapbox_vector_tile.decode(data, default_options={"y_coord_down": True}).get("units")
    out = []
    for f in (layer or {}).get("features", []):
        p, g = f["properties"], shape(f["geometry"])
        if g.geom_type not in ("Polygon", "MultiPolygon"): continue
        text = " ".join(str(p.get(k) or "") for k in ("name", "lith", "lith_class1")).lower()
        color = str(p.get("color") or "").lower()
        if (p.get("best_age_bottom") is None and "ice" not in text and "glacier" not in text) and ("water" in text or not color or color == "#000000"): continue
        if str(p.get("name") or "").strip().lower() in ("water", "lake", "lakes", "ocean", "sea", "open water", "water body"): continue
        out.append((p, g))
    return out

def polygons(g):
    if g.is_empty: return []
    if g.geom_type == "Polygon": return [g]
    return [q for part in getattr(g, "geoms", []) for q in polygons(part)]

def key(p, coarse):
    age = str(p.get("age") or p.get("t_int") or "").strip()
    if coarse:
        return (str(p.get("color") or "#cccccc").lower(), str(p.get("t_int") or ""), str(p.get("b_int") or ""), str(p.get("lith_class1") or ""), "")
    return (str(p.get("color") or "#cccccc").lower(), str(p.get("t_int") or ""), str(p.get("b_int") or ""), str(p.get("lith") or p.get("lith_type1") or p.get("lith_class1") or "").strip()[:90], "")

def dissolve(items, coarse, clip):
    groups, names, info = collections.defaultdict(list), {}, {}
    for p, g in items:
        k = key(p, coarse); groups[k].append(g)
        names.setdefault(k, collections.Counter())[str(p.get("name") or "").strip()] += g.area; info.setdefault(k, p)
    parts = []
    for k, gs in groups.items():
        whole = shapely.union_all(shapely.make_valid(np.array(gs)), grid_size=1)
        if clip is not None: whole = whole.intersection(clip, grid_size=1)
        for q in polygons(whole): parts.append((k, q))
    return parts, names, info

def absorb(parts, smallest):
    """Give areas too small for the scale to the neighbour with the longest common border."""
    for limit in (smallest / 4, smallest):
        geoms = [q for _, q in parts]
        if not geoms: return parts
        tree = shapely.STRtree(geoms); alive = [True] * len(parts); extra = collections.defaultdict(list); target = {}
        area = shapely.area(np.array(geoms))
        for i in np.argsort(area):
            if area[i] >= limit: break
            near = [j for j in tree.query(geoms[i], predicate="intersects") if j != i]
            best, length = None, 0
            for j in near:
                if area[j] < area[i]: continue
                common = geoms[i].intersection(geoms[j]).length
                if common > length: best, length = j, common
            if best is None:
                alive[i] = area[i] >= limit / 3
            else: target[i] = best; alive[i] = False
        for i in target:
            j = target[i]
            while j in target: j = target[j]
            extra[j].append(geoms[i])
        fresh = [(parts[i][0], shapely.union_all([geoms[i], *extra[i]], grid_size=1) if i in extra else geoms[i]) for i in range(len(parts)) if alive[i]]
        by = collections.defaultdict(list)
        for k, g in fresh: by[k].append(g)
        parts = [(k, q) for k, gs in by.items() for q in polygons(shapely.union_all(gs, grid_size=1))]
    return parts

def simplify(parts, tolerance):
    if not parts: return parts
    out = shapely.coverage_simplify(np.array([q for _, q in parts]), tolerance, simplify_boundary=False)
    return [(k, r) for (k, _), g in zip(parts, out) for r in polygons(g if g.is_valid else shapely.make_valid(g)) if r.area > 0]

def degrees(ring, z, x, y, scale):
    n = 2 ** z * 4096; c = np.asarray(ring.coords)
    lon = (c[:, 0] + x * 4096) / n * 360 - 180
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * (c[:, 1] + y * 4096) / n))))
    q = np.round(np.stack([lon, lat], 1) * scale).astype(np.int64)
    q = q[np.concatenate([[True], np.any(np.diff(q, axis=0) != 0, axis=1)])]
    if len(q) < 4: return None
    d = np.diff(q, axis=0, prepend=np.zeros((1, 2), np.int64)); return d.reshape(-1).tolist()

def write(path, parts, names, info, z, x, y, scale, prefix):
    features = []
    for k, q in sorted(parts, key=lambda a: -a[1].area):
        rings = [r for r in (degrees(ring, z, x, y, scale) for ring in [q.exterior, *q.interiors]) if r]
        if not rings: continue
        color, t, b, lith, _ = k; p = info[k]; common = names[k].most_common(1)[0]
        name = common[0] if common[1] > .6 * sum(names[k].values()) else ""
        properties = {"id": f"{prefix}{len(features)}", "c": color, "p": period(p), "a": t if t == b else f"{b}–{t}" if t and b else t or b, "t": p.get("best_age_top"), "b": p.get("best_age_bottom"), "l": lith}
        if name: properties["n"] = name[:120]
        features.append({"type": "Feature", "properties": properties, "geometry": {"type": "Polygon", "coordinates": rings}})
    if not features: return 0, 0
    text = json.dumps({"type": "FeatureCollection", "scale": scale, "features": features}, ensure_ascii=False, separators=(",", ":")).encode()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f: f.write(gzip.compress(text, 9, mtime=0))
    return len(features), sum(len(r) // 2 for f in features for r in f["geometry"]["coordinates"])

def land_mask():
    data = json.load(urllib.request.urlopen(LAND, timeout=120))
    return [q for f in data["features"] for q in polygons(shape(f["geometry"]))]

def local_land(tree, land, z, x, y, reach):
    n = 2 ** z; west, east = x / n * 360 - 180, (x + 1) / n * 360 - 180
    lat = lambda v: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * v / n))))
    south, north = lat(y + 1), lat(y); pad = (east - west) * .05
    view = box(west - pad, max(-85.05, south - pad), east + pad, min(85.05, north + pad))
    hit = [land[i].intersection(view) for i in tree.query(view, predicate="intersects")]
    if not hit: return None
    size = n * 4096
    project = lambda c: np.stack([(c[:, 0] + 180) / 360 * size - x * 4096, (1 - np.arcsinh(np.tan(np.radians(np.clip(c[:, 1], -85.05, 85.05)))) / np.pi) / 2 * size - y * 4096], 1)
    whole = shapely.union_all(shapely.make_valid(shapely.transform(np.array(hit), project)))
    return shapely.buffer(whole, reach, quad_segs=2)

# level: source zoom, land margin, smallest area, tolerance (all in tile units), scale
LEVELS = {1: (3, 2, 60, 1.6, 1000), 2: (6, 8, 420, 5, 10000), 3: (6, 8, 12, .75, 10000)}

def build(tile, raw, out, tree, land):
    z, x, y = tile; items = read(z, x, y, raw); report = []
    if not items: return report
    reach = 4096 * OVERLAP; frame = box(-reach, -reach, 4096 + reach, 4096 + reach)
    for level, (source, margin, smallest, tolerance, scale) in LEVELS.items():
        if source != z: continue
        ground = local_land(tree, land, z, x, y, margin)
        if ground is None: continue
        parts, names, info = dissolve(items, False, frame.intersection(ground))
        parts = simplify(absorb(parts, smallest), tolerance)
        n, v = write(f"{out}/{level}/{x}-{y}.json.gz", parts, names, info, z, x, y, scale, f"{level}-{x}-{y}-")
        if n: report.append((level, x, y, len(items), n, v, os.path.getsize(f"{out}/{level}/{x}-{y}.json.gz")))
    return report

def main():
    mode = sys.argv[1]
    if mode == "fetch":
        part, parts, raw = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; os.makedirs(raw, exist_ok=True)
        with ThreadPoolExecutor(2) as pool: sizes = list(pool.map(lambda t: fetch(*t, raw), jobs(part, parts)))
        print("tiles", len(sizes), "with data", sum(s > 0 for s in sizes), sum(sizes) // 1000000, "MB"); return
    land = land_mask(); tree = shapely.STRtree(land)
    if mode == "tiles":
        part, parts, raw, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5]
        only = os.environ.get("ONLY"); todo = [tuple(map(int, t.split("/"))) for t in only.split()] if only else jobs(part, parts)
        for tile in todo:
            start = time.time()
            try: report = build(tile, raw, out, tree, land)
            except Exception as error: print("FAILED", tile, repr(error)[:200], flush=True); continue
            for level, x, y, source, n, v, size in report: print(f"L{level} {x}/{y} source {source} features {n} vertices {v} {size // 1024} kB {time.time() - start:.0f} s", flush=True)
        return
    raw, out = sys.argv[2], sys.argv[3]; items = []
    for x in range(8):
        for y in range(8):
            frame = box(0, 0, 4096, 4096)
            parts, names, info = dissolve(read(3, x, y, raw), True, frame)
            items += [(info[k], shapely.affinity.translate(q, x * 4096, y * 4096)) for k, q in parts]
    ground = shapely.union_all(shapely.make_valid(shapely.transform(np.array(land), lambda c: np.stack([(c[:, 0] + 180) / 360 * 32768, (1 - np.arcsinh(np.tan(np.radians(np.clip(c[:, 1], -85.05, 85.05)))) / np.pi) / 2 * 32768], 1))))
    parts, names, info = dissolve(items, True, shapely.buffer(ground, 4, quad_segs=2))
    for names_of in names.values(): names_of.clear(); names_of[""] = 1
    parts = simplify(absorb(parts, 260), 7)
    n = 8  # one square of zoom 0 measured in the units of zoom 3
    n, v = write_world(f"{out}/world.json.gz", parts, names, info); print("world features", n, "vertices", v, os.path.getsize(f"{out}/world.json.gz") // 1024, "kB")

def write_world(path, parts, names, info):
    global degrees; plain = degrees
    def degrees(ring, z, x, y, scale):
        c = np.asarray(ring.coords); return plain(Polygon(c / 8).exterior, 0, 0, 0, scale)
    return write(path, parts, names, info, 0, 0, 0, 1000, "0-")

if __name__ == "__main__": main()
