"""Split the airports into small files in data/airports (called by build-airports.py).

world.json.gz: airports with 10 or more destinations, shown from afar, and the list of squares.
X-Y.json.gz: the smaller ones, shown from zoom 5, in squares of 30 degrees from 180 W, 90 N.
links.json.gz: the flights with the places of all airports, loaded once one is selected.
"""
import collections, glob, gzip, json, os

SIZE = 30

def split(features, routes, folder):
    os.makedirs(folder, exist_ok=True)
    for old in glob.glob(folder + "/*.gz"): os.remove(old)
    def save(name, value):
        with open(f"{folder}/{name}.json.gz", "wb") as f: f.write(gzip.compress(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0))
    collection = lambda items, **more: {"type": "FeatureCollection", "scale": 10000, **more, "features": items}
    squares = collections.defaultdict(list)
    for f in features:
        if f["properties"]["d"] < 10:
            lon, lat = (c / 1e4 for c in f["geometry"]["coordinates"]); squares[f"{int((lon + 180) // SIZE) % (360 // SIZE)}-{int((90 - lat) // SIZE)}"].append(f)
    save("world", collection([f for f in features if f["properties"]["d"] >= 10], tiles=sorted(squares)))
    for name, items in squares.items(): save(name, collection(items))
    save("links", {"ids": [f["properties"]["id"] for f in features], "cities": [f["properties"]["g"] or f["properties"]["n"] for f in features],
                   "at": [c for f in features for c in f["geometry"]["coordinates"]], "routes": routes})
