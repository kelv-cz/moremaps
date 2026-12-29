"""Build data/gdp-2024-grid.json.

Value = GDP (PPP, current 2024 international dollars) of the 0.25 degree cell divided
by the area of the whole cell, sea included, in units of UNIT dollars per km2.

The 30 arc-second total is used because the 5 arc-minute one loses islands
(Male has almost nothing there). The record says 2021 dollars, but its 2024
national figures are the World Bank's current-price ones (USA 85,810).
"""
import hashlib, json, math, os, urllib.request
import numpy as np
import rasterio
from rasterio.windows import Window

BASE = 'https://zenodo.org/records/18429133/files/'
TOTAL = ('rast_gdpTot_1990_2024_30arcsec.tif', 'b72337b0240006226389b048a2baa141')
OUT = 'data/gdp-2024-grid.json'
UNIT = 50000

def fetch(item):
    name, want = item
    path = os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), name)
    md5 = hashlib.md5()
    req = urllib.request.Request(BASE + name + '?download=1', headers={'User-Agent': 'moremaps-build'})
    with urllib.request.urlopen(req, timeout=300) as src, open(path, 'wb') as dst:
        while block := src.read(1 << 20):
            md5.update(block); dst.write(block)
    assert md5.hexdigest() == want, name
    return path

A, F = 6378.137, 1 / 298.257223563
E = math.sqrt(F * (2 - F))
def q(lat):
    s = math.sin(math.radians(lat))
    return (1 - E * E) * (s / (1 - E * E * s * s) + math.atanh(E * s) / E)
area = np.array([A * A * math.radians(.25) * (q(90 - y * .25) - q(89.75 - y * .25)) / 2 for y in range(720)])

fine, seen = np.zeros((2160, 4320)), np.zeros((2160, 4320), bool)
with rasterio.open(fetch(TOTAL)) as r:
    assert r.descriptions[-1] == 'gdp_2024'
    t = r.transform  # its grid is shifted, so bin by the centre of each pixel
    col = np.clip(((t.c + (np.arange(r.width) + .5) * t.a + 180) * 12).astype(int), 0, 4319)
    for y in range(0, r.height, 120):
        n = min(120, r.height - y)
        a = r.read(r.count, window=Window(0, y, r.width, n)).astype('f8')
        ok = np.isfinite(a) & (a >= 0)
        a = np.where(ok, a, 0)
        row = ((90 - (t.f + (y + np.arange(n) + .5) * t.e)) * 12).astype(int)
        for k in np.unique(row):
            fine[k] += np.bincount(col, a[row == k].sum(axis=0), 4320)
            seen[k] |= np.bincount(col, ok[row == k].any(axis=0), 4320) > 0
print('Source world GDP', f'{fine.sum():.4g}', flush=True)
cell = fine.reshape(720, 3, 1440, 3).sum(axis=(1, 3))
valid = seen.reshape(720, 3, 1440, 3).any(axis=(1, 3))
print('World GDP', f'{cell.sum():.4g}')
assert 1.85e14 < cell.sum() < 2.1e14
dens = cell / area[:, None]
def at(lat, lon):
    return dens[int((90 - lat) * 4), int((lon + 180) * 4)]
for n, la, lo in [('New York', 40.7, -73.9), ('Praha', 50.08, 14.43), ('Male', 4.17, 73.51), ('Delhi', 28.6, 77.2),
                  ('Kinshasa', -4.35, 15.3), ('Tokyo', 35.7, 139.7), ('Vysocina', 49.4, 15.6)]:
    print(n, f'{at(la, lo) / 1e6:.2f} M$/km2')
box = (slice(330, 364), slice(1008, 1017))
print('Maldives GDP', f'{cell[box].sum():.4g}')
assert 7e9 < cell[box].sum() < 2e10
top5 = np.argsort(dens.ravel())[::-1][:12]
print('Top', [(90 - (i // 1440 + .5) * .25, -180 + (i % 1440 + .5) * .25, round(dens.ravel()[i] / 1e6)) for i in top5])
grid = np.floor(dens / UNIT + .5).astype(int)
print('Max', grid.max(), 'cells shown', int((grid > 0).sum()), 'populated but hidden', int(((dens > 0) & (grid == 0)).sum()))
for m in [.025, .05, .1, .5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]:
    print(f'>= {m} M$/km2:', int((dens >= m * 1e6).sum()))
assert grid.max() < 65535
values = [[int(v) if o else None for v, o in zip(*row)] for row in zip(grid, valid)]
data = dict(width=1440, height=720, west=-180, north=90, stepDegrees=0.25,
            order='row-major north to south, west to east', nodata=65535,
            units=f'{UNIT} international dollars (PPP, 2024 prices) per km²',
            aggregation='GDP of the cell / area of the whole cell including water, rounded to integer',
            source='Kummu et al. 2025, total GDP PPP 2024, 30 arc-seconds, doi:10.5281/zenodo.18429133, CC BY 4.0', values=values)
with open(OUT, 'w') as f:
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
print(os.path.getsize(OUT), 'bytes')
