"""Build data/airports.json.gz: airports of the world and the flights between them.

  python scripts/build-airports.py

Airports: OurAirports (public domain). Flights: OpenFlights (ODbL), the 2014 list
brought in line with airspace closures since 2022: no flights to Ukraine and to
closed airports in southern Russia, none between Russia or Belarus and the
countries that closed their sky to them. A flight that would cross Ukraine goes
around it. Flights of those countries also go around Russia and Belarus.
"""
import collections, csv, gzip, heapq, io, json, math, os, re, urllib.request
import numpy as np, shapely
from shapely.geometry import shape

get = lambda u: urllib.request.urlopen(u, timeout=120).read().decode("utf-8")
AIRPORTS = "https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv"
ROUTES = "https://raw.githubusercontent.com/jpatokal/openflights/master/data/routes.dat"
COUNTRIES = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson"
MOVED = {"TXL": "BER", "SXF": "BER", "TSE": "NQZ", "TIP": "MJI", "REP": "SAI", "KIV": "RMO", "NAY": "PKX", "FRU": "BSZ"}
# The list gives the village next to the runway; people know the city.
CITY = dict(x.split(":") for x in """BEN:Benghazi|MVD:Montevideo|SUV:Suva|SZB:Kuala Lumpur|VVO:Vladivostok|PAC:Panama City|TTN:Trenton|LXA:Lhasa|NOC:Knock|SDJ:Sendai|FEZ:Fez|GOA:Genoa|
JNB:Johannesburg|GOI:Goa|FKB:Karlsruhe|TIA:Tirana|XNN:Xining|PIK:Glasgow|LJU:Ljubljana|SKP:Skopje|VRN:Verona|ANU:St. John's|ORN:Oran|DJE:Djerba|SWA:Shantou|WMI:Warsaw|FLR:Florence|LEJ:Leipzig|MRU:Mauritius|
ZAG:Zagreb|TRN:Turin|JER:Jersey|GCI:Guernsey|LIL:Lille|LIN:Milan|MXP:Milan|BGY:Milan Bergamo|CFU:Corfu|CHQ:Chania|ISB:Islamabad|MFM:Macau|NRN:Weeze|NGO:Nagoya|ADB:İzmir|HHN:Hahn|NAP:Naples|HAJ:Hanover|
KRK:Kraków|FUE:Fuerteventura|ACE:Lanzarote|BSL:Basel|OTP:Bucharest|VCE:Venice|PTY:Panama City|LYS:Lyon|LPA:Gran Canaria|MRS:Marseille|EDI:Edinburgh|CGN:Cologne|SAW:Istanbul|ATH:Athens|NRT:Tokyo|KUL:Kuala Lumpur|
IAD:Washington|BRU:Brussels|CCS:Caracas|SID:Sal|BVC:Boa Vista|RUN:Réunion|TRF:Oslo Torp|PIE:St. Petersburg|FDH:Friedrichshafen|MAH:Menorca|PMV:Margarita""".replace("\n", "").split("|"))
CLOSED = set("ROV KRR AAQ EGO BZK URS LPK VOZ".split())
WEST = set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE NO IS LI CH GB GG JE IM GI FO GL US CA PR VI GU JP KR AU NZ MC AL ME MK MD UA".split())
PARIAH = {"RU", "BY"}

def unit(lon, lat):
    a, b = np.radians(lon), np.radians(lat); return np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], -1)

def arc(a, b, step=25):
    """Points of the great circle between two unit vectors, about every 25 km."""
    w = math.acos(max(-1, min(1, float(a @ b)))); n = max(2, int(w * 6371 / step) + 1); t = np.linspace(0, 1, n)[:, None]
    p = a + (b - a) * t if w < 1e-6 else (np.sin((1 - t) * w) * a + np.sin(t * w) * b) / math.sin(w)
    return np.degrees(np.arctan2(p[:, 1], p[:, 0])), np.degrees(np.arcsin(np.clip(p[:, 2], -1, 1))), w * 6371

class Sky:
    """Shortest way around closed countries."""
    def __init__(self, shapes, margin, extra=()):
        self.closed = shapely.union_all([s.simplify(.05) for s in shapes]).buffer(-.03); shapely.prepare(self.closed)
        ring = shapely.union_all([s.simplify(margin / 2) for s in shapes]).buffer(margin, quad_segs=2).simplify(margin / 4); near = []
        for g in getattr(ring, "geoms", [ring]):
            if g.area > 1: near += [(x, y) for x, y in g.exterior.coords[:-1] if y < 79 and -180 <= x <= 180]
        self.nodes = [n for n in [*near, *extra] if not shapely.contains_xy(self.closed, *n)]; self.v = unit(*np.array(self.nodes).T); self.edges = collections.defaultdict(list)
        for i in range(len(self.v)):
            for j in range(i):
                d = self.free(self.v[i], self.v[j])
                if d: self.edges[i].append((j, d)); self.edges[j].append((i, d))
    def free(self, a, b, top=80):
        # A way around stays below 80 degrees north: over the pole it looks broken on a flat map.
        x, y, d = arc(a, b, 8); return 0 if y.max() > top or shapely.contains_xy(self.closed, x, y).any() else max(d, .1)
    def around(self, a, b):
        """None if the direct flight is free, otherwise the turning points."""
        if self.free(a, b, 90): return None
        start = {i: d for i in range(len(self.v)) if (d := self.free(a, self.v[i]))}; end = {i: d for i in range(len(self.v)) if (d := self.free(b, self.v[i]))}
        queue = [(d, i, (i,)) for i, d in start.items()]; heapq.heapify(queue); done = set(); best = (1e9, None)
        while queue:
            d, i, way = heapq.heappop(queue)
            if d >= best[0]: break
            if i in done: continue
            done.add(i)
            if i in end and d + end[i] < best[0]: best = (d + end[i], way)
            for j, e in self.edges[i]:
                if j not in done: heapq.heappush(queue, (d + e, j, way + (j,)))
        return [self.nodes[i] for i in best[1]] if best[1] else False

def main():
    rows = [r for r in csv.DictReader(io.StringIO(get(AIRPORTS))) if r["iata_code"]]; known = {r["iata_code"]: r for r in rows if r["type"] != "closed"}
    pairs = collections.defaultdict(set)
    for line in csv.reader(io.StringIO(get(ROUTES))):
        a, b = (MOVED.get(c, c) for c in (line[2], line[4]))
        if a != b and a in known and b in known: pairs[min(a, b), max(a, b)].add(line[0])
    before = len(pairs)
    def flies(a, b):
        x, y = known[a]["iso_country"], known[b]["iso_country"]
        return not ("UA" in (x, y) or a in CLOSED or b in CLOSED or x in PARIAH and y in WEST or y in PARIAH and x in WEST)
    pairs = {k: v for k, v in pairs.items() if flies(*k)}; degree = collections.Counter(c for k in pairs for c in k)
    use = [r for r in known.values() if r["type"] == "large_airport" or r["type"] == "medium_airport" and r["scheduled_service"] == "yes" or degree[r["iata_code"]]]
    use.sort(key=lambda r: (degree[r["iata_code"]], r["type"] == "medium_airport", r["iata_code"])); index = {r["iata_code"]: n for n, r in enumerate(use)}
    land = {f["properties"]["ISO_A2_EH"]: shape(f["geometry"]) for f in json.loads(get(COUNTRIES))["features"]}
    crimea = shapely.box(32.3, 44.3, 36.7, 46.2)
    russia = shapely.union_all([g for g in land["RU"].geoms if g.area > 3]); ukraine = shapely.union_all([land["UA"], land["RU"].intersection(crimea)]).buffer(1.2).buffer(-1.2)  # with the Sea of Azov
    polar = [(-169.5, 66), (-172, 60), (170, 52), (160, 47), (146, 44), (180, 72), (-175, 76)]
    skies = {False: Sky([ukraine], .5), True: Sky([ukraine, russia, land["BY"]], .6, polar)}
    print("nodes", {k: len(s.nodes) for k, s in skies.items()}); routes, turned, lost = [], 0, 0
    for (a, b), airlines in sorted(pairs.items()):
        p, q = known[a], known[b]; u, v = (unit(float(r["longitude_deg"]), float(r["latitude_deg"])) for r in (p, q))
        way = skies[p["iso_country"] in WEST or q["iso_country"] in WEST].around(u, v)
        if way is False: lost += 1; print("no way", a, b); continue
        route = [index[a], index[b], len(airlines)]
        if way: turned += 1; route += [[round(x * 100), round(y * 100)] for x, y in way]
        routes.append(route)
    features = []
    for n, r in enumerate(use):
        city = CITY.get(r["iata_code"]) or re.sub(r"\s*[(/,].*", "", r["municipality"]).strip(); p = {"id": r["iata_code"], "n": r["name"], "g": city, "i": r["iso_country"], "o": r["icao_code"] or r["ident"], "d": degree[r["iata_code"]]}
        if r["elevation_ft"]: p["h"] = round(int(r["elevation_ft"]) * .3048)
        if r["wikipedia_link"].startswith("http"): p["w"] = r["wikipedia_link"].replace("http://", "https://")
        features.append({"type": "Feature", "properties": p, "geometry": {"type": "Point", "coordinates": [round(float(r["longitude_deg"]) * 1e4), round(float(r["latitude_deg"]) * 1e4)]}})
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "airports.json.gz")
    with open(out, "wb") as f: f.write(gzip.compress(json.dumps({"type": "FeatureCollection", "scale": 10000, "features": features, "routes": routes}, ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0))
    print("airports", len(features), "routes", before, "->", len(routes), "around", turned, "lost", lost, os.path.getsize(out) // 1024, "kB"); print([(r["iata_code"], degree[r["iata_code"]]) for r in use[-12:]])
    # Independent check of the finished paths.
    hit = 0; ua = ukraine.buffer(-.05); shapely.prepare(ua)
    for r in routes:
        points = [unit(*(np.array(features[r[0]]["geometry"]["coordinates"]) / 1e4)), *[unit(x / 100, y / 100) for x, y in r[3:]], unit(*(np.array(features[r[1]]["geometry"]["coordinates"]) / 1e4))]
        hit += any(shapely.contains_xy(ua, *arc(p, q, 10)[:2]).any() for p, q in zip(points, points[1:]))
    print("routes over Ukraine:", hit)

if __name__ == "__main__": main()
