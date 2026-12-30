"""Build data/trade-2025-top30.json.gz: goods trade between countries in 2025.

  python scripts/build-trade.py imts.txt

Source: IMF, International Trade in Goods by partner country (IMTS), annual series
XG_FOB_USD and MG_CIF_USD from api.imf.org (dataflow IMF.STA,IMTS). The input has one
line per country, without groups of countries:

  CZE|total exports|DEU89696,SVK21471,...|total imports|DEU65716,...

in millions of US dollars, partners by ISO alpha-3 code. A missing total is the sum
of partners. Taiwan does not report to the IMF; its trade is what partners report.
"""
import gzip, json, sys, urllib.request

TOP = 30
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_%s.geojson"
place = {"WBG": ("PS", 35.27, 31.95)}
shapes = [f["properties"] for part in ("countries", "map_units") for f in json.load(urllib.request.urlopen(NE % part, timeout=120))["features"]]
# A country's own code first: remote islands also carry the code of their owner.
for key in ("ADM0_A3", "ISO_A3_EH", "SU_A3"):
    for p in shapes: place.setdefault(p[key], (p["ISO_A2_EH"], p["LABEL_X"], p["LABEL_Y"]))
place["KOS"] = ("XK", *place["KOS"][1:])

trade = {}
for line in open(sys.argv[1]):
    code, x, xs, m, ms = line.rstrip("\n").split("|")
    sides = [{e[:3]: float(e[3:]) for e in s.split(",") if e} for s in (xs, ms)]
    trade[code] = [(float(t) or sum(s.values()), s) for t, s in zip((x, m), sides)]
mirror = [{c: trade[c][1 - i][1]["TWN"] for c in trade if "TWN" in trade[c][1 - i][1]} for i in (0, 1)]
trade["TWN"] = [(sum(s.values()), s) for s in mirror]

codes = sorted(trade); number = {c: i for i, c in enumerate(codes)}; features = []; links = []
for c in codes:
    a2, lon, lat = place[c]; (x, xs), (m, ms) = trade[c]
    features.append({"type": "Feature", "properties": {"id": c, "i": a2, "x": round(x), "m": round(m), **({"mirror": 1} if c == "TWN" else {})},
                     "geometry": {"type": "Point", "coordinates": [round(lon * 100), round(lat * 100)]}})
    both = sorted(((p, xs.get(p, 0), ms.get(p, 0)) for p in {*xs, *ms} if p in number), key=lambda e: (-e[1] - e[2], e[0]))
    links.append([[number[p], round(a, 1), round(b, 1)] for p, a, b in both if a + b >= .1][:TOP])  # partner, exports, imports
out = {"type": "FeatureCollection", "scale": 100, "features": features, "links": links}
with open("data/trade-2025-top30.json.gz", "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", mtime=0) as z: z.write(json.dumps(out, separators=(",", ":")).encode())
print(len(codes), "countries")
