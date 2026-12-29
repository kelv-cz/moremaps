"""Build data/gdp-2024-grid.json.

Value = GDP (PPP, 2021 international dollars) of the 0.25 degree cell divided
by the area of the whole cell, sea included, in units of UNIT dollars per km2.

The 30 arc-second total is used because the 5 arc-minute one loses islands
(Male has almost nothing there). The downscaled totals drift from the national
accounts, so every country is scaled to its reported GDP per capita x people.
"""
import hashlib, json, math, os, urllib.request
import numpy as np
import rasterio
from rasterio.windows import Window

BASE = 'https://zenodo.org/records/18429133/files/'
TOTAL = ('rast_gdpTot_1990_2024_30arcsec.tif', 'b72337b0240006226389b048a2baa141')
ADM0 = ('rast_adm0_gdp_perCapita_1990_2024.tif', '59882c44cceebd453a44f278a5c040db')
ADM2 = ('rast_adm2_gdp_perCapita_1990_2024.tif', '0aedd8d85b682f5ee84bf286300f39bb')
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

def per_capita(item):
    with rasterio.open(fetch(item)) as r:
        assert r.shape == (2160, 4320) and r.count == 35
        return r.read(35).astype('f8')

def fill(a, n=3):  # let coastal and island cells take a neighbour's value
    for _ in range(n):
        p = np.pad(a, 1, constant_values=np.nan)
        near = np.stack([p[1 + y:2161 + y, 1 + x:4321 + x] for y in (-1, 0, 1) for x in (-1, 0, 1)])
        best = np.where(np.isfinite(near), near, -1).max(axis=0)
        a = np.where(np.isfinite(a), a, np.where(best > 0, best, np.nan))
    return a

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
adm0, adm2 = fill(per_capita(ADM0)), fill(per_capita(ADM2))
adm2 = np.where(np.isfinite(adm2), adm2, adm0)
known = np.isfinite(adm0) & (fine > 0)
print('GDP without a country', f'{fine[~known].sum():.3g}')
# National GDP per capita is unique enough to serve as the country key.
keys, idx = np.unique(adm0[known], return_inverse=True)
people = np.bincount(idx, fine[known] / adm2[known])
source = np.bincount(idx, fine[known])
factor = keys * people / source
print('Derived world population', f'{people.sum():.4g}', 'countries', len(keys))
for i in np.argsort(source)[::-1][:25]:
    print(f'  pc {keys[i]:.0f} people {people[i] / 1e6:.1f}M source {source[i] / 1e12:.2f}T factor {factor[i]:.3f}')
print('Factor range', factor.min(), factor.max())
fine[known] *= factor[idx]
cell = fine.reshape(720, 3, 1440, 3).sum(axis=(1, 3))
valid = seen.reshape(720, 3, 1440, 3).any(axis=(1, 3))
print('World GDP', f'{cell.sum():.4g}')
assert 1.5e14 < cell.sum() < 1.9e14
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
            units=f'{UNIT} international dollars (PPP, 2021 prices) per km²',
            aggregation='GDP of the cell / area of the whole cell including water, rounded to integer',
            source='Kummu et al. 2025, total GDP PPP 2024, 30 arc-seconds, scaled to national GDP per capita, doi:10.5281/zenodo.18429133, CC BY 4.0', values=values)
with open(OUT, 'w') as f:
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
print(os.path.getsize(OUT), 'bytes')
