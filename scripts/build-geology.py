"""Build the Geology layer from Macrostrat's vector map (CC BY 4.0).

  python scripts/build-geology.py low RAW                   zoom 5 source tiles
  python scripts/build-geology.py fetch PART PARTS RAW      zoom 6 and 8 source tiles
  python scripts/build-geology.py tiles PART PARTS RAW OUT  levels 2 and 3
  python scripts/build-geology.py world RAW OUT             level 1, level 0, index

  level 0  below zoom 4.5  continental maps, whole world, large areas only
  level 1  zoom 4.5-6.5    continental maps, squares of zoom 4
  level 2  zoom 6.5-7.5    national maps generalised, squares of zoom 6
  level 3  from zoom 7.5   national maps, squares of zoom 7; made for zoom 10
Macrostrat has no national maps for much of Asia. The continental map fills
those gaps, and squares without any national map are left out: the browser then
keeps the level below. Set LAND to a local copy of the land mask if needed.
Files are GeoJSON with delta coded integer coordinates, like the other layers.
"""
import gzip, json, math, os, re, sys, time, urllib.request, urllib.error, collections, functools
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
    return [t for i, t in enumerate((6, x, y) for x in range(64) for y in range(64)) if i % parts == part]

def children(z, x, y): return [(z + 1, 2 * x + i, 2 * y + j) for i in (0, 1) for j in (0, 1)]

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
    if not os.path.exists(path) and z < 9:
        return [(p, shapely.affinity.translate(shapely.affinity.scale(g, .5, .5, origin=(0, 0)), i * 2048, j * 2048)) for i in (0, 1) for j in (0, 1) for p, g in read(z + 1, 2 * x + i, 2 * y + j, raw)]
    data = open(path, "rb").read() if os.path.exists(path) else b""
    if not data: return []
    layer = mapbox_vector_tile.decode(data, default_options={"y_coord_down": True}).get("units")
    out = []
    for f in (layer or {}).get("features", []):
        p, g = f["properties"], shape(f["geometry"])
        name = str(p.get("name") or "").strip().lower()
        if "submarine" in name or "oceanic crust" in name: continue
        if g.geom_type not in ("Polygon", "MultiPolygon"): continue
        text = " ".join(str(p.get(k) or "") for k in ("name", "lith", "lith_class1")).lower()
        color = str(p.get("color") or "").lower()
        if (p.get("best_age_bottom") is None and "ice" not in text and "glacier" not in text) and ("water" in text or not color or color == "#000000"): continue
        if str(p.get("name") or "").strip().lower() in ("water", "lake", "lakes", "ocean", "sea", "open water", "water body"): continue
        if p.get("best_age_bottom") is None and color in ("#777777", "#000000", ""):
            p["color"] = "#f3f9fc" if re.search(r"\b(ice|glaciers?|snow)\b", text) else "#c6c1b8"
        out.append((p, g))
    return out

def crop(items, z, x, y, z2, x2, y2):
    """Units of a tile seen from a tile further down."""
    k = 2 ** (z2 - z); ox, oy = (x2 - x * k) * 4096, (y2 - y * k) * 4096; frame = box(-20, -20, 4116, 4116); out = []
    for p, g in items:
        g = shapely.affinity.translate(shapely.affinity.scale(g, k, k, origin=(0, 0)), -ox, -oy)
        if g.intersects(frame): out.append((p, g))
    return out

def filled(items, ground, below):
    """Add the continental map where the national one is missing."""
    if not items: return items
    known = shapely.union_all(shapely.buffer(np.array([g for _, g in items], dtype=object), 1.5, quad_segs=1))
    gap = shapely.buffer(ground.difference(known), -6).buffer(8)
    if gap.is_empty or gap.area < .004 * 4096 ** 2: return items
    more = [(p, shapely.make_valid(g).intersection(gap)) for p, g in below()]
    return [(p, g) for p, g in more if g.area > 0] + items

def polygons(g):
    if g.is_empty: return []
    if g.geom_type == "Polygon": return [g]
    return [q for part in getattr(g, "geoms", []) for q in polygons(part)]

def key(p, coarse):
    age = str(p.get("age") or p.get("t_int") or "").strip()
    if coarse:
        return (str(p.get("color") or "#cccccc").lower(), str(p.get("t_int") or ""), str(p.get("b_int") or ""), str(p.get("lith_class1") or ""), "")
    return (str(p.get("color") or "#cccccc").lower(), str(p.get("t_int") or ""), str(p.get("b_int") or ""), str(p.get("lith") or p.get("lith_type1") or p.get("lith_class1") or "").strip()[:90], "")

def coverage(items, coarse, clip):
    """One clean mosaic: node all borders together, then give every face the unit
    under it. Without this, neighbours simplify apart and leave gaps."""
    names, info, keys, geoms = {}, {}, [], []
    for p, g in items:
        k = key(p, coarse)
        names.setdefault(k, collections.Counter())[str(p.get("name") or "").strip()] += g.area; info.setdefault(k, p)
        for q in polygons(g): keys.append(k); geoms.append(q)
    geoms = np.array(geoms, dtype=object)
    lines = shapely.boundary(geoms)
    lines = np.append(lines, [shapely.boundary(clip)])
    faces = np.array(polygons(shapely.polygonize([shapely.union_all(lines, grid_size=1)])), dtype=object)
    if not len(faces): return [], faces, names, info
    points = shapely.point_on_surface(faces); shapely.prepare(clip)
    inside = shapely.contains_properly(clip, points); faces, points = faces[inside], points[inside]
    if not len(faces): return [], faces, names, info
    # Later units are drawn over earlier ones; small ones win over large ones.
    size = shapely.area(geoms); shapely.prepare(geoms)
    owner = np.full(len(faces), -1); a, b = shapely.STRtree(points).query(geoms, predicate="intersects")
    for u in np.argsort(-size[a], kind="stable"): owner[b[u]] = a[u]
    return [keys[o] if o >= 0 else None for o in owner], faces, names, info

def borders(faces):
    """Length of the common border of every pair of faces."""
    coords, index = shapely.get_coordinates(faces, return_index=True); c = np.round(coords).astype(np.int64)
    ring = shapely.get_rings(faces, return_index=True); rc, ri = shapely.get_coordinates(ring[0], return_index=True); rc = np.round(rc).astype(np.int64)
    same = ri[1:] == ri[:-1]; a, b, f = rc[:-1][same], rc[1:][same], ring[1][ri[1:]][same]
    code = lambda v: (v[:, 0] + 100000) * 1000003 + v[:, 1] + 100000
    p, q = code(a), code(b); low, high = np.minimum(p, q), np.maximum(p, q); order = np.lexsort((high, low))
    low, high, f = low[order], high[order], f[order]; d = np.hypot(*(a - b).T)[order]
    pair = (low[1:] == low[:-1]) & (high[1:] == high[:-1]) & (f[1:] != f[:-1])
    table = collections.defaultdict(lambda: collections.defaultdict(float))
    for i, j, w in zip(f[1:][pair], f[:-1][pair], d[1:][pair]): table[i][j] += w; table[j][i] += w
    return table

def merge(labels, faces, smallest):
    """Join faces of one unit, then give areas too small for the scale to the
    neighbour with the longest common border, smallest first."""
    import heapq
    table = borders(faces); area = shapely.area(faces).astype(float); parent = list(range(len(faces))); members = [[i] for i in parent]
    def find(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    def join(i, j):  # i disappears in j
        parent[i] = j; members[j] += members[i]; area[j] += area[i]
        for k, w in table.pop(i, {}).items():
            k = find(k)
            if k == j: table[j].pop(i, None); continue
            table[k].pop(i, None); table[k][j] = table[k].get(j, 0) + w; table[j][k] = table[j].get(k, 0) + w
    for i in range(len(faces)):
        for j in list(table[i]):
            a, b = find(i), find(j)
            if a != b and labels[a] == labels[b]: join(*((a, b) if len(members[a]) < len(members[b]) else (b, a)))
    queue = [(area[i], i) for i in range(len(faces)) if find(i) == i and area[i] < smallest]; heapq.heapify(queue)
    while queue:
        size, i = heapq.heappop(queue)
        if find(i) != i or size != area[i]: continue
        near = [(w * (.3 if labels[k] is None else 1), k) for k, w in table[i].items() if k != i]
        if not near: continue
        best = max(near)[1]
        if labels[i] is None and labels[best] is None: join(i, best); continue
        # Unmapped slivers close; unmapped lakes and islands keep their size.
        join(i, best)
        for k in list(table[best]):
            if labels[k] == labels[best]: join(k, best)
        if area[best] < smallest: heapq.heappush(queue, (area[best], best))
    out = []
    for i in range(len(faces)):
        if parent[i] != i or labels[i] is None or area[i] < smallest / 3: continue
        for q in polygons(shapely.coverage_union_all(faces[members[i]])): out.append((labels[i], q))
    return out

def simplify(parts, tolerance):
    if not parts: return parts
    out = shapely.coverage_simplify(np.array([q for _, q in parts], dtype=object), tolerance, simplify_boundary=True)
    return [(k, r) for (k, _), g in zip(parts, out) for r in polygons(g) if r.area > 0]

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
    data = json.load(open(os.environ["LAND"]) if os.environ.get("LAND") else urllib.request.urlopen(LAND, timeout=120))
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

WORLD_AREA, WORLD_TOLERANCE = 900, 15  # in units of zoom 3
# level: zoom of the squares, land margin, smallest area, tolerance (in tile units), scale
LEVELS = {1: (4, 3, 170, 3.4, 500), 2: (6, 8, 640, 7.5, 2500), 3: (7, 16, 64, 3, 4000)}

def build(level, x, y, items, out, tree, land, below=None):
    z, margin, smallest, tolerance, scale = LEVELS[level]
    if not items: return
    start = time.time(); reach = 4096 * OVERLAP; ground = local_land(tree, land, z, x, y, margin)
    if ground is None: return
    if below: items = filled(items, ground.intersection(box(0, 0, 4096, 4096)), below)
    labels, faces, names, info = coverage(items, False, box(-reach, -reach, 4096 + reach, 4096 + reach).intersection(ground))
    if not any(labels): return
    path = f"{out}/{level}/{x}-{y}.json.gz"
    n, v = write(path, simplify(merge(labels, faces, smallest), tolerance), names, info, z, x, y, scale, f"{level}-{x}-{y}-")
    if n: print(f"L{level} {x}/{y} source {len(items)} features {n} vertices {v} {os.path.getsize(path) // 1024} kB {time.time() - start:.0f} s", flush=True)

def main():
    mode = sys.argv[1]
    if mode in ("low", "fetch"):
        raw = sys.argv[-1]; os.makedirs(raw, exist_ok=True)
        with ThreadPoolExecutor(5) as pool:
            if mode == "low": sizes = list(pool.map(lambda t: fetch(*t, raw), [(5, x, y) for x in range(32) for y in range(32)]))
            else:
                first = jobs(int(sys.argv[2]), int(sys.argv[3])); sizes = list(pool.map(lambda t: fetch(*t, raw), first))
                there = [t for t in first if not os.path.exists(f"{raw}/6-{t[1]}-{t[2]}.mvt") or os.path.getsize(f"{raw}/6-{t[1]}-{t[2]}.mvt")]
                sizes += list(pool.map(lambda t: fetch(*t, raw), [c for t in there for m in children(*t) for c in children(*m)]))
        print("tiles", len(sizes), sum(sizes) // 1000000, "MB"); return
    land = land_mask(); tree = shapely.STRtree(land)
    if mode == "tiles":
        part, parts, raw, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5]
        only = os.environ.get("ONLY"); todo = [tuple(map(int, t.split("/"))) for t in only.split()] if only else jobs(part, parts)
        for z, x, y in todo:
            try:
                items = read(6, x, y, raw)
                if not items: continue
                base = functools.lru_cache(None)(lambda: read(5, x // 2, y // 2, raw))
                build(2, x, y, items, out, tree, land, lambda: crop(base(), 5, x // 2, y // 2, 6, x, y))
                for _, a, b in children(6, x, y):
                    fine = [(p, shapely.affinity.translate(shapely.affinity.scale(g, .5, .5, origin=(0, 0)), (c - 2 * a) * 2048, (d - 2 * b) * 2048)) for _, c, d in children(7, a, b) for p, g in read(8, c, d, raw)]
                    build(3, a, b, fine, out, tree, land, lambda: crop(base(), 5, x // 2, y // 2, 7, a, b))
            except Exception as error: print("FAILED", z, x, y, repr(error)[:300], flush=True)
        return
    raw, out = sys.argv[2], sys.argv[3]; labels, faces, names, info = [], [], {}, {}
    for x in range(16):
        for y in range(16):
            items = read(4, x, y, raw)
            if not items: continue
            build(1, x, y, items, out, tree, land)
            ground = local_land(tree, land, 4, x, y, 6)
            if ground is None: continue
            l, f, n, i = coverage(items, True, box(0, 0, 4096, 4096).intersection(ground))
            if not any(l): continue
            # Generalise each square first, then join them, in units of zoom 3.
            parts = merge(l, f, 500); names.update({k: collections.Counter({"": 1}) for k in n}); info.update(i)
            labels += [k for k, _ in parts]; faces += [shapely.affinity.scale(shapely.affinity.translate(q, x * 4096, y * 4096), .5, .5, origin=(0, 0)) for _, q in parts]
    lines = shapely.union_all(shapely.boundary(np.array(faces, dtype=object)), grid_size=1)
    mosaic = np.array(polygons(shapely.polygonize([lines])), dtype=object); points = shapely.point_on_surface(mosaic)
    owner = [None] * len(mosaic); a, b = shapely.STRtree(points).query(np.array(faces, dtype=object), predicate="intersects")
    for u, v in zip(a, b): owner[v] = labels[u]
    parts = simplify(merge(owner, mosaic, WORLD_AREA), WORLD_TOLERANCE)
    n, v = write_world(f"{out}/world.json.gz", parts, names, info); print("world features", n, "vertices", v, os.path.getsize(f"{out}/world.json.gz") // 1024, "kB")
    levels = {l: sorted(f[:-8] for f in os.listdir(f"{out}/{l}")) for l in "123" if os.path.isdir(f"{out}/{l}")}
    with open(f"{out}/index.json.gz", "wb") as f: f.write(gzip.compress(json.dumps(levels, separators=(",", ":")).encode(), 9, mtime=0))
    print("index", {l: len(t) for l, t in levels.items()}, "features", n)

def write_world(path, parts, names, info):
    global degrees; plain = degrees
    def degrees(ring, z, x, y, scale):
        c = np.asarray(ring.coords); return plain(Polygon(c / 8).exterior, 0, 0, 0, scale)
    return write(path, parts, names, info, 0, 0, 0, 1000, "0-")

if __name__ == "__main__": main()
