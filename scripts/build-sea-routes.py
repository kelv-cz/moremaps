"""Build data/sea-routes.json.gz: main ports of the world and the sea routes between them.

  python scripts/build-sea-routes.py scripts/sea-ports.txt

Needs networkx, numpy, shapely and searoute (pip install searoute). The maritime network is
Eurostat's SeaRoute (from the Oak Ridge National Laboratory shipping lanes) as adapted by
searoute-py. Containers of the 51 busiest ports in 2024: Wikipedia, List of busiest container
ports. A route is the shortest way by sea through Suez, Panama and other straits, without the
Arctic passages. On the open sea it follows great circles. How busy a line is, is an estimate
from the size of the ports it connects.
"""
import collections, gzip, json, math, sys, urllib.request
import networkx as nx, numpy as np, shapely
from shapely.geometry import shape
from searoute.data import marnet_dict, ports_dict

LAND = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson"
FIX = {"MAPTM": (-5.50, 35.885), "USBOS": (-71.03, 42.355), "IDMAK": (119.41, -5.125), "INMUN": (69.70, 22.74), "HKHKG": (114.12, 22.335),
       "CNTAC": (121.25, 31.6), "CNQZH": (108.6, 21.7), "CNRZH": (119.55, 35.37), "CNLYG": (119.45, 34.74), "CNYIK": (122.09, 40.29), "CNYNT": (121.39, 37.56), "CNDGG": (113.57, 22.9), "VNCMT": (107.03, 10.53)}
# Every port gets routes to these ports of all regions and to its nearest neighbours.
HUBS = "CNSHA SGSIN JPTYO AEJEA INNSA NLRTM GRPIR MAPTM USNYC USLAX USHOU PAONX BRSSZ ZADUR NGAPP AUSYD CLVAP USSEA".split()
R = math.pi / 180

def unit(p): return np.array([math.cos(p[1] * R) * math.cos(p[0] * R), math.cos(p[1] * R) * math.sin(p[0] * R), math.sin(p[1] * R)])
def dist(a, b):
    h = math.sin((b[1] - a[1]) * R / 2) ** 2 + math.cos(a[1] * R) * math.cos(b[1] * R) * math.sin((b[0] - a[0]) * R / 2) ** 2
    return 12742 * math.asin(min(1, math.sqrt(h)))
def turn(p): return (round((p[0] + 180) % 360 - 180, 4), round(p[1], 4))

land = shapely.union_all([shape(f["geometry"]) for f in json.load(urllib.request.urlopen(LAND, timeout=120))["features"]])
coast = land.simplify(.02).buffer(.2, quad_segs=2); shapely.prepare(coast)
known = {}
def free(a, b):
    """Is the great circle on the open sea, not too close to a coast or the ice?"""
    key = (a, b) if a < b else (b, a)
    if key not in known:
        u, v = unit(a), unit(b); w = math.acos(max(-1, min(1, float(u @ v)))); n = max(2, int(w * 6371 / 10)); t = np.linspace(0, 1, n)[:, None]
        p = (np.sin((1 - t) * w) * u + np.sin(t * w) * v) / math.sin(w) if w > 1e-6 else u + (v - u) * t
        lat = np.degrees(np.arcsin(np.clip(p[:, 2], -1, 1)))
        known[key] = lat.max() < 72 and lat.min() > -57 and not shapely.contains_xy(coast, np.degrees(np.arctan2(p[:, 1], p[:, 0])), lat).any()
    return known[key]

graph = nx.Graph()
for a, ends in marnet_dict.edge_list.items():
    for b, d in ends.items():
        A, B = turn(a), turn(b)
        if A != B and d.get("passage") not in ("northwest", "don-volga"): graph.add_edge(A, B, weight=dist(A, B))
sea = list(max(nx.connected_components(graph), key=len))
place = {v["port"]: k for k, v in ports_dict.node_list.items() if v.get("port")} | FIX
ports = []
for line in open(sys.argv[1], encoding="utf-8"):
    code, (name, cs, teu) = line[:5], line[6:].rstrip("\n").split("|"); p = tuple(round(x, 3) for x in place[code])
    near = min(sea, key=lambda q: dist(p, q)); graph.add_edge(p, near, weight=dist(p, near) + .001)
    ports.append((code, name, cs, int(teu or 0), p))
size = {p[0]: p[3] or 900 for p in ports}; at = {p[0]: p[4] for p in ports}
length, path = {}, {}
for p in ports:
    length[p[0]], path[p[0]] = nx.single_source_dijkstra(graph, p[4])

pairs = set(); shown = set()
for code in at:
    order = sorted((c for c in at if c != code), key=lambda c: length[code][at[c]])
    near, far = order[:4], [c for c in order if c in HUBS]
    pairs |= {tuple(sorted((code, c))) for c in near + far}
    # The map itself shows the routes of large ports and the nearest ones of the others.
    shown |= {tuple(sorted((code, c))) for c in near[:3] + (far if size[code] >= 7000 or code in HUBS else far[:3])}
big = [c for c in at if size[c] >= 7000]; shown |= {(a, b) for a in big for b in big if a < b}

def traffic(a, b): return math.sqrt(size[a] * size[b]) / math.sqrt(max(1500, length[a][at[b]])) / 60
use = collections.Counter()
for a, b in shown:
    way = path[a][at[b]]
    for e in zip(way, way[1:]): use[tuple(sorted(e))] += traffic(a, b)
MAIN, MIDDLE = 60, 12
def smooth(way):
    """Busy lanes stay as they are, the rest of the way goes straight where the sea is free."""
    out = [way[0]]; i = 0
    while i < len(way) - 1:
        end = i + 1
        if use[tuple(sorted(way[i:i + 2]))] < MAIN:
            last = i + 1
            while last < len(way) - 1 and use[tuple(sorted(way[last:last + 2]))] < MAIN: last += 1
            end = next((j for j in range(last, i + 1, -1) if free(way[i], way[j])), i + 1)
        out.append(way[end]); i = end
    return out

routes = {pair: smooth(path[pair[0]][at[pair[1]]]) for pair in pairs}
flow = collections.Counter()
for a, b in shown:
    way = routes.get((a, b)) or smooth(path[a][at[b]])
    for e in zip(way, way[1:]): flow[tuple(sorted(e))] += traffic(a, b)

def chains(edges):
    """Join pieces with common ends into long lines."""
    ends = collections.defaultdict(set); lines = []
    for a, b in edges: ends[a].add(b); ends[b].add(a)
    def walk(a):
        line = [a]
        while ends[a]:
            b = ends[a].pop(); ends[b].discard(a); line.append(b); a = b
            if len(ends[a]) != 1: break
        return line
    for start in sorted(ends, key=lambda n: len(ends[n]) == 2):
        while ends[start]: lines.append(walk(start))
    return lines
def pack(line):
    """Hundredths of a degree, every point as the difference from the previous one."""
    out = []; x = y = 0
    for lon, lat in line:
        u, v = round(lon * 100), round(lat * 100)
        if not out or u != x or v != y: out += [u - x, v - y]; x, y = u, v
    return out
def thin(line):
    keep = [line[0]]  # Points closer than about 3 km are not visible.
    for p in line[1:-1]:
        if dist(keep[-1], p) > 3: keep.append(p)
    return keep + [line[-1]]

# Straits and canals on the way, one bit for each; the names are in earth-globe-options.js.
STRAITS = [(32.35, 30.5), (-79.75, 9.15), (43.35, 12.6), (-5.6, 35.95), (101.5, 2.6), (56.45, 26.45), (29.07, 41.15), (1.4, 51), (18.4, -35), (-70.9, -53.4)]
def straits(way):
    return sum(1 << i for i, s in enumerate(STRAITS) if any(dist(s, p) < (130 if i == 8 else 60) for p in way[1:-1]))

level = lambda v: 2 if v >= MAIN else 1 if v >= MIDDLE else 0
lanes = [[pack(l) for l in chains([e for e, v in flow.items() if level(v) == k])] for k in range(3)]
number = {p[0]: i for i, p in enumerate(ports)}
out = {"type": "FeatureCollection", "scale": 1000, "lanes": lanes,
       "features": [{"type": "Feature", "properties": {"id": c, "n": n, **({"cs": cs} if cs and cs != n else {}), **({"t": t} if t else {})}, "geometry": {"type": "Point", "coordinates": [round(x * 1000) for x in p]}} for c, n, cs, t, p in ports],
       "routes": [[number[a], number[b], round(length[a][at[b]]), pack(thin(w)), straits(path[a][at[b]])] for (a, b), w in sorted(routes.items())]}
with open("data/sea-routes.json.gz", "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", mtime=0) as z: z.write(json.dumps(out, separators=(",", ":"), ensure_ascii=False).encode())
print(len(ports), "ports", len(routes), "routes", [len(l) for l in lanes], "lines", [sum(len(x) // 2 for x in l) for l in lanes], "points")
