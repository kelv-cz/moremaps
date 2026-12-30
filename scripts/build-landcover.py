"""Build the Land Cover layer from ESA WorldCover 2021 (CC BY 4.0, 10 m).

  python scripts/build-landcover.py fetch cover.tif      most common cover of every 30 arc seconds
  python scripts/build-landcover.py build cover.tif OUT  polygons, as in build-climate.py

Land cover is a fine mosaic, so it is generalised more than soils: a stronger
blur and larger smallest areas, above all far out. A cell counts as built-up from
a third of its area, otherwise towns would drown in fields. Water stays empty.
"""
import collections, importlib.util, json, os, re, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.features import rasterize
from rasterio.transform import from_origin

spec = importlib.util.spec_from_file_location("zones", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build-climate.py"))
zones = importlib.util.module_from_spec(spec); sys.modules["zones"] = zones; spec.loader.exec_module(zones)
zones.LEVELS = {1: (4, 2 * zones.FINE, 2.2, 110, .03, 1000), 2: (6, zones.FINE, 1.3, 24, .0075, 5000)}
zones.WORLD = (.1, 1.8, 40, .13, 200)
zones.REACH = {0: 2, 1: 3, 2: 4}

BUCKET = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/"
CODES = [80, 10, 20, 30, 40, 50, 60, 70, 90, 95, 100]  # position = our number; 0 water, 5 built-up
NUMBER = np.zeros(256, np.uint8); NUMBER[CODES] = range(11)
N = 360  # cells of a 3 degree tile

def tiles():
    token, out = "", []
    while True:
        text = urllib.request.urlopen(BUCKET + "?list-type=2&prefix=v200/2021/map/" + (f"&continuation-token={urllib.parse.quote(token, safe='')}" if token else ""), timeout=60).read().decode()
        out += re.findall(r"<Key>([^<]*_Map\.tif)</Key>", text); more = re.search(r"<NextContinuationToken>([^<]*)<", text)
        if not more: return out
        token = more[1]

def cells(key):
    s, lat, w, lon = re.search(r"_([NS])(\d+)([EW])(\d+)_Map", key).groups(); south, west = int(lat) * (1 if s == "N" else -1), int(lon) * (1 if w == "E" else -1)
    for attempt in range(4):
        try:
            with rasterio.open("/vsicurl/" + BUCKET + key) as r: factors = r.overviews(1)
            level = max((i for i, f in enumerate(factors) if f <= 16), default=None)
            with rasterio.open("/vsicurl/" + BUCKET + key, **({} if level is None else {"overview_level": level})) as r: a = r.read(1)
            break
        except Exception as error:
            if attempt == 3: raise RuntimeError(f"{key} {error!r}")
    y, x = (np.arange(n) * N // n for n in a.shape); known = a > 0
    index = (y[:, None] * N + x[None, :]) * 11 + NUMBER[a]; count = np.bincount(index[known], minlength=N * N * 11).reshape(N, N, 11)
    total = count.sum(2); best = count.argmax(2).astype(np.uint8); best[(count[:, :, 5] * 3 >= total) & (total > 0)] = 5; best[total == 0] = 0
    return round((90 - south - 3) * 120), round((west + 180) * 120), best

def fetch(path):
    keys = tiles(); print("tiles", len(keys), flush=True); world = np.zeros((21600, 43200), np.uint8)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY=4, GDAL_HTTP_RETRY_DELAY=2, CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif"), ThreadPoolExecutor(24) as pool:
        for n, (top, left, a) in enumerate(pool.map(cells, keys)):
            world[top:top + N, left:left + N] = a
            if n % 300 == 0: print(n, flush=True)
    with rasterio.open(path, "w", driver="GTiff", width=43200, height=21600, count=1, dtype="uint8", crs="EPSG:4326", transform=from_origin(-180, 90, 1 / 120, 1 / 120), compress="deflate") as r: r.write(world, 1)

def largest(world):
    """Countries with the largest areas of each cover, for the texts of the layer."""
    adm = json.load(urllib.request.urlopen(zones.NE + "ne_50m_admin_0_countries.geojson", timeout=120))["features"]; a = world[5::10, 5::10]
    who = rasterize([(f["geometry"], n + 1) for n, f in enumerate(adm)], a.shape, transform=from_origin(-180, 90, 1 / 12, 1 / 12), dtype="uint16")
    weight = np.repeat(np.cos(np.radians(90 - (np.arange(a.shape[0]) + .5) / 12))[:, None], a.shape[1], 1); land = weight[a > 0].sum()
    for k in range(1, 11):
        m = a == k; c = np.bincount(who[m], weights=weight[m], minlength=len(adm) + 1); c[0] = 0
        print("LARGEST", k, f"{weight[m].sum() / land:.1%}", ", ".join(f"{adm[i - 1]['properties']['NAME']} {c[i] / c.sum():.0%}" for i in np.argsort(-c)[:6]))

if __name__ == "__main__":
    if sys.argv[1] == "fetch": fetch(sys.argv[2])
    else:
        with rasterio.open(sys.argv[2]) as r: a = r.read(1)
        largest(a); zones.build(a, sys.argv[3])
