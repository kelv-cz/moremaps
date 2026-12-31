"""Build data/resources.json.gz: oil and gas areas, coal mines and mineral deposits.

  python scripts/build-resources.py SOURCES      (SOURCES: the branch resources-data)

  fields.geojson.gz      Fields of NETL's Global Oil & Gas Infrastructure database v10.3.1
                         (CC BY / ODC-BY). Used: its world set of petroleum fields, which is
                         PRIO's PETRODATA. That set leaves out the United States.
  provinces.geojson.gz   USGS geologic provinces, World Petroleum Assessment 2000 (public
                         domain): whole producing basins of the United States.
  coal.json.gz           Coal mines of Climate TRACE (CC BY 4.0), the largest sources only.
  deposits.geojson.gz    USGS Major mineral deposits of the world (public domain).
Coordinates are delta coded integers like in the other layers.
"""
import collections, gzip, json, math, re, sys
import shapely
from shapely.geometry import shape
SRC = sys.argv[1]
load = lambda name: json.load(gzip.open(f"{SRC}/{name}"))
# Codes of the source: gas for Barents or Scotian Shelf, oil for Reconcavo, both for the North Sea.
KIND = {"1": "og", "2": "gas", "3": "oil", "4": "og"}
US = """Permian Basin|Western Gulf|Gulf Cenozoic OCS|East Texas Basin|Louisiana-Mississippi Salt Basins|Andarko Basin|Arkoma Basin|Bend Arch-Fort Worth Basin
San Joaquin Basin|Los Angeles Basin|Ventura Basin|Santa Maria Basin|Sacramento Basin|Appalachian Basin|Illinois Basin|Michigan Basin|Williston Basin|Powder River Basin
Denver Basin|San Juan Basin|Uinta-Piceance Basins|Southwestern Wyoming|Big Horn Basin|Wind River Basin|Northern Alaska|Paradox Basin|Cherokee Platform|Black Warrior Basin""".replace("\n", "|").split("|")
SHORT = {"Russian Federation": "Russia", "United States of America": "United States", "Syrian Arab Republic": "Syria", "Viet Nam": "Vietnam", "Brunei Darussalam": "Brunei", "Republic of Moldova": "Moldova",
         "Democratic Republic of the Congo": "DR Congo", "Democratic People's Republic of Korea": "North Korea", "Republic of Korea": "South Korea", "Lao People's Democratic Republic": "Laos", "United Republic of Tanzania": "Tanzania"}
country = lambda text: ", ".join(dict.fromkeys(SHORT.get(n, re.sub(r"\s*(\(.*?\)|, .*)", "", n)) for n in (s.strip() for s in (text or "").split(";")) if n))
def size(g):
    total = 0
    for p in shapely.get_parts(g):
        for k, ring in enumerate([p.exterior, *p.interiors]):
            c = list(ring.coords); s = abs(sum(math.radians(b[0] - a[0]) * (2 + math.sin(math.radians(a[1])) + math.sin(math.radians(b[1]))) for a, b in zip(c, c[1:]))) * 6371 ** 2 / 2
            total += -s if k else s
    return total
def pack(ring, scale=1000):
    out, x, y, n = [], 0, 0, 0
    for a, b in ring.coords:
        u, v = round(a * scale), round(b * scale)
        if out and u == x and v == y: continue
        out += [u - x, v - y]; x, y, n = u, v, n + 1
    return out if n > 3 else None
areas = []
def area(key, name, kind, countries, g, whole):
    g = shapely.make_valid(g.simplify(.015)); parts = [p for p in shapely.get_parts(g) if p.geom_type == "Polygon" and p.area > .0005]
    if not parts: print("lost", name); return
    km = size(shapely.MultiPolygon(parts))
    p = {"id": key, "name": name, "k": kind, "c": countries, "area": round(km)}
    if whole: p["w"] = 1
    coordinates = [[r for r in map(pack, [q.exterior, *q.interiors]) if r] for q in parts]
    areas.append({"type": "Feature", "properties": p, "geometry": {"type": "MultiPolygon", "coordinates": [c for c in coordinates if c]}})
slug = lambda s: re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
groups = collections.defaultdict(list); title = {}
for f in load("fields.geojson.gz")["features"]:
    p = f["properties"]
    if "location_of_the_worlds_petroleum" not in p["MD_Source"]: continue
    name = re.sub(r"\s+", " ", p["Facility_Name"] or "Unnamed area").strip(); title.setdefault(slug(name), name)
    groups[slug(name), KIND[p["Type"]]].append((shapely.make_valid(shape(f["geometry"])), p["MD_Country"]))
for (key, kind), items in groups.items():
    area(f"{key}-{kind}", title[key], kind, country(";".join(c or "" for _, c in items)), shapely.union_all([g for g, _ in items]), False)
found = collections.defaultdict(list)
for f in load("provinces.geojson.gz")["features"]:
    if 5000 <= f["properties"]["CODE"] < 6000 and f["properties"]["NAME"] in US: found[f["properties"]["NAME"]].append(shapely.make_valid(shape(f["geometry"])))
print("missing provinces:", set(US) - set(found))
for name, items in found.items(): area("us-" + slug(name), name.replace("Andarko", "Anadarko").replace("Gulf Cenozoic OCS", "Gulf Coast shelf (Cenozoic)"), "og", "United States", shapely.union_all(items), True)
areas.sort(key=lambda f: -f["properties"]["area"])

# The first commodity of a deposit gives it its colour.
RULES = [("dia", r"diamond"), ("gem", r"gem|emerald|ruby|sapphire|jade|opal|topaz|amethyst|tourmaline|kunzite|lapis|amber|aquamarine"), ("u", r"uranium"), ("li", r"lithium"), ("ree", r"ree\b|rare|scandium"),
         ("pge", r"pge|platinum|palladium"), ("au", r"gold"), ("ag", r"silver"), ("cu", r"copper"), ("fe", r"iron"), ("al", r"aluminum|bauxite"), ("ni", r"nickel|cobalt"), ("pb", r"lead|zinc"),
         ("sn", r"tin\b|tungsten"), ("alloy", r"manganese|chromium|molybdenum|vanadium|niobium|columbium|tantalum"), ("ti", r"titanium|zircon"), ("fert", r"phosph|potash|potassium|sylvite"), ("coal", r"coal")]
def kind(text):
    first = re.split(r",(?![^(]*\))", text)[0].strip().lower(); head = first if first.startswith("gem") else re.split(r"-", first)[0]
    for part in (head, first):
        for key, rule in RULES:
            if re.search(rule, part): return key
    return "ind"
spots = []
for f in load("deposits.geojson.gz")["features"]:
    p = f["properties"]
    if not f["geometry"] or not (p["commodity"] or "").strip(): continue
    lon, lat = f["geometry"]["coordinates"]
    if abs(lon) > 180 or abs(lat) > 90 or (abs(lon) < .01 and abs(lat) < .01): print("bad place", p["dep_name"]); continue
    text = re.sub(r"\s+", " ", p["commodity"]).strip().replace("PGE", "platinum group").replace("REE", "rare earths"); text = text[0].upper() + text[1:]
    q = {"id": f"d{p['rec_id']}", "name": (p["dep_name"] or "").strip() or "Unnamed deposit", "k": kind(p["commodity"]), "c": (p["country"] or "").strip(), "m": text}
    if p["dep_type"] and p["dep_type"] != "Unclassified": q["t"] = p["dep_type"]
    spots.append((lon, lat, q))
for m in {m["Id"]: m for m in load("coal.json.gz")}.values():
    lon, lat = m["Centroid"]["Geometry"]; year = (m["EmissionsSummary"][0].get("Activity") or 0) / 1e6
    spots.append((lon, lat, {"id": f"c{m['Id']}", "name": re.sub(r" Coal Mine$", " coal mine", m["Name"].strip()), "k": "coal", "i": m["Country"], "p": round(year, 2)}))
# Zoom from which a spot shows: neighbours of the same kind keep a distance on the screen.
GAP = 34
by = collections.defaultdict(list)
for s in spots: by[s[2]["k"]].append(s)
merc = lambda lat: math.degrees(math.asinh(math.tan(math.radians(max(-85, min(85, lat))))))
for key, items in by.items():
    items.sort(key=lambda s: -(s[2].get("p") or 0)) if key == "coal" else None; taken = []
    for z in range(2, 8):
        gap = GAP * 360 / (256 * 2 ** z)
        for s in items:
            if "z" in s[2] or (key == "ind" and z < 5): continue  # salt and clay would cover the rest
            x, y = s[0], merc(s[1])
            if z == 7 or all(abs(x - a) > gap or abs(y - b) > gap or math.hypot(x - a, y - b) > gap for a, b in taken): s[2]["z"] = z; taken.append((x, y))
points = [{"type": "Feature", "properties": p, "geometry": {"type": "Point", "coordinates": [round(x * 1000), round(y * 1000)]}} for x, y, p in spots]
out = json.dumps({"type": "FeatureCollection", "scale": 1000, "features": areas + points}, separators=(",", ":"), ensure_ascii=False).encode()
with open("data/resources.json.gz", "wb") as f: f.write(gzip.compress(out, 9, mtime=0))
ids = [f["properties"]["id"] for f in areas + points]; assert len(ids) == len(set(ids)), [k for k, n in collections.Counter(ids).items() if n > 1]
print(len(areas), "areas", len(points), "points", collections.Counter(p["k"] for *_, p in spots).most_common(), collections.Counter(p["z"] for *_, p in spots))
print("other:", collections.Counter(p["m"] for *_, p in spots if p["k"] == "ind").most_common(12))
