"""Build data/languages.json.gz: where the languages of the world are spoken today.

  python scripts/build-languages.py path/to/asher2007world

Areas: Asher & Moseley (2007), Atlas of the World's Languages, digitised by Glottography
(https://github.com/Glottography/asher2007world, contemporary areas, CC BY 4.0), simplified
to about 1 km. Groups and endangerment: Glottolog (CC BY 4.0).
Smaller areas come later and lie over the larger ones. g is the group (see GROUPS in
earth-globe-options.js), s one of five shades: neighbours in a group differ.
"""
import csv, gzip, io, json, math, sys, urllib.request
import shapely
from shapely.geometry import shape
from shapely.strtree import STRtree

G = "https://raw.githubusercontent.com/glottolog/glottolog-cldf/master/cldf/"
rows = lambda f: csv.DictReader(io.StringIO(urllib.request.urlopen(G + f, timeout=300).read().decode("utf-8")))
names, macro = {}, {}
for r in rows("languages.csv"): names[r["ID"]] = r["Name"]; macro[r["ID"]] = r["Macroarea"]
lineage, danger = {}, {}
for r in rows("values.csv"):
    if r["Parameter_ID"] == "classification": lineage[r["Language_ID"]] = r["Value"].split("/")
    elif r["Parameter_ID"] == "aes": danger[r["Language_ID"]] = r["Code_ID"].removeprefix("aes-")
BRANCH = [("germ1287", "germanic"), ("ital1284", "romance"), ("slav1255", "slavic"), ("indo1321", "indoaryan"), ("iran1269", "iranian"), ("indo1319", "indoeuropean"),
          ("semi1276", "semitic"), ("afro1255", "afroasiatic"), ("narr1281", "bantu"), ("atla1278", "atlantic"), ("sini1245", "chinese"), ("sino1245", "tibetan"),
          ("turk1311", "turkic"), ("ural1272", "uralic"), ("mong1349", "mongolic"), ("tung1282", "tungusic"), ("aust1307", "austronesian"), ("drav1251", "dravidian"),
          ("aust1305", "austroasiatic"), ("taik1256", "taikadai"), ("kore1284", "korean"), ("japo1237", "japonic"), ("eski1264", "eskimo")]
AREA = {"Africa": "africa", "Papunesia": "papua", "Australia": "australia", "North America": "namerica", "South America": "samerica", "Eurasia": "eurasia"}
# Areas of the atlas that the source does not link to Glottolog, by their number: the clear ones.
CLEAR = {n: g for g, ns in dict(semitic="656 3383 6414 4453 650 5430 5363 652 1972 2037 5871 1028 4226 661 5640 2291 1922 1970 1606 3688 1603 5556 1267 2697 1918", afroasiatic="1264 127", austronesian="847 1182 4502 2236",
         bantu="2840 2981 3736", atlantic="3963 5529 1629 4461 1550 5253", chinese="5667", taikadai="4730", iranian="5674 5394", turkic="6782", tibetan="5697 6795 6787 3869 1474 3993", namerica="2035 1195 4112 1828 1278 1926 2007 1836").items() for n in ns.split()}
def group(code):
    if code.startswith("atlas"): return CLEAR.get(code[5:], "unknown")
    line = [*lineage.get(code, []), code]
    return next((g for c, g in BRANCH if c in line), AREA.get(macro.get(code), "eurasia"))
def size(geometry):
    """Square kilometres on the sphere."""
    total = 0
    for part in getattr(geometry, "geoms", [geometry]):
        for k, ring in enumerate([part.exterior, *part.interiors]):
            c = [(math.radians(x), math.sin(math.radians(y))) for x, y in ring.coords]
            total += (1 if k == 0 else -1) * abs(sum((b[0] - a[0]) * (a[1] + b[1]) / 2 for a, b in zip(c, c[1:])))
    return total * 6371.0 ** 2

# The file of languages leaves out areas that Glottolog has as a group (Persian, Malagasy,
# Albanian...). They are taken from the original areas of the atlas, under its names.
folder = sys.argv[1] + "/cldf/contemporary/"; load = lambda f: json.load(open(folder + f))["features"]
source = [(f["properties"]["cldf:languageReference"], f["properties"]["title"], shapely.make_valid(shape(f["geometry"]))) for f in load("languages.geojson")]
known = {code for code, *_ in source}; groups = {}
for f in load("features.geojson"):
    p = f["properties"]; code = p.get("cldf:languageReference") or "atlas" + p["id"]
    if p["id"] == "278":  # Aramaic: one of its areas is Armenia, where 97% speak Armenian. Give it back.
        parts = shapely.get_parts(shape(f["geometry"])); armenia = [g for g in parts if g.contains(shapely.Point(44.5, 40.2))]; assert len(armenia) == 1
        source = [("clas1252", "Aramaic", shapely.MultiPolygon([g for g in parts if g is not armenia[0]])) if e[0] == "clas1252" else e for e in source]
        groups.setdefault(("east2768", "Armenian"), []).append(shapely.make_valid(armenia[0]))
    if not known & {code, *lineage.get(code, [])}: groups.setdefault((code, p["name"]), []).append(shapely.make_valid(shape(f["geometry"])))
print("added", sorted(name for _, name in groups))
taken = set(); tree = STRtree([full for *_, full in source])
for (code, name), areas in list(groups.items()):
    # A dialect inside languages that are already there would only hide them.
    whole = shapely.union_all(areas); under = shapely.union_all([source[k][2] for k in tree.query(whole, "intersects")])
    if code.startswith("atlas") and whole.intersection(under).area > .7 * whole.area: continue
    source.append((code + "-" + str(len(taken)) if code in taken else code, name, shapely.union_all(areas))); taken.add(code)
items = []
for code, title, full in source:
    base = code.split("-")[0]; slim = shapely.make_valid(full.simplify(.01))
    parts = [g for g in shapely.get_parts(slim) if g.geom_type == "Polygon" and g.area > 0] or [g for g in shapely.get_parts(full) if g.geom_type == "Polygon"]
    big = max(g.area for g in parts); parts = [g for g in parts if g.area >= min(big, .0004)]
    line = lineage.get(base, []) or ([base] if base in names else [])
    items.append(dict(id=code, name=title, family=names.get(line[0]) if line and names.get(line[0]) != "Bookkeeping" else None, branch=names.get(line[-1]) if len(line) > 1 else None, danger=danger.get(base), g=group(base), area=size(full), geo=shapely.MultiPolygon([g for g in parts])))
items.sort(key=lambda i: -i["area"])
tree = STRtree([i["geo"] for i in items])
for n, i in enumerate(items):
    near = {items[k].get("s") for k in tree.query(i["geo"].buffer(.05), "intersects") if k != n and items[k]["g"] == i["g"]}
    i["s"] = next((s for s in (2, 0, 4, 1, 3) if s not in near), n % 5)
def pack(ring):
    out, x, y, n = [], 0, 0, 0
    for a, b in ring.coords:
        u, v = round(a * 1000), round(b * 1000)
        if out and u == x and v == y: continue
        out += [u - x, v - y]; x, y, n = u, v, n + 1
    return out if n > 3 else None
features = []; points = 0
for i in items:
    coordinates = [[r for r in map(pack, [g.exterior, *g.interiors]) if r] for g in i["geo"].geoms]; coordinates = [c for c in coordinates if c]
    if not coordinates: print("lost", i["name"]); continue
    points += sum(len(r) // 2 for c in coordinates for r in c)
    features.append({"type": "Feature", "properties": {k: v for k, v in dict(id=i["id"], name=i["name"], f=i["family"], b=i["branch"], e=i["danger"], g=i["g"], s=i["s"], area=round(i["area"])).items() if v is not None},
                     "geometry": {"type": "MultiPolygon", "coordinates": coordinates}})
with open("data/languages.json.gz", "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", mtime=0) as z:
    z.write(json.dumps({"type": "FeatureCollection", "scale": 1000, "features": features}, separators=(",", ":"), ensure_ascii=False).encode())
import collections
print(len(features), "languages", points, "points", collections.Counter(i["g"] for i in items).most_common())
print(collections.Counter(i["danger"] for i in items))
print([ (i["name"], i["family"], i["branch"]) for i in items if i["g"] in ("eurasia", "indoeuropean")])
