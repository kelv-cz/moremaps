"""Build data/gdp-2024-grid.json.

Value = GDP (PPP, 2021 international dollars) of the 0.25 degree cell divided
by the area of the whole cell, sea included, in units of UNIT dollars per km2.
"""
import hashlib, json, math, os, urllib.request
import numpy as np
import rasterio

URL = 'https://zenodo.org/records/18429133/files/rast_gdpTot_1990_2024_5arcmin.tif?download=1'
MD5 = '25b38c030acb6c528bfb9c72970c2876'
OUT = 'data/gdp-2024-grid.json'
UNIT = 50000
path = os.environ.get('RUNNER_TEMP', '/tmp') + '/gdp.tif'
md5 = hashlib.md5()
req = urllib.request.Request(URL, headers={'User-Agent': 'moremaps-build'})
with urllib.request.urlopen(req, timeout=120) as src, open(path, 'wb') as dst:
    while block := src.read(1 << 20):
        md5.update(block); dst.write(block)
assert md5.hexdigest() == MD5, 'checksum'

A, F = 6378.137, 1 / 298.257223563
E = math.sqrt(F * (2 - F))
def q(lat):
    s = math.sin(math.radians(lat))
    return (1 - E * E) * (s / (1 - E * E * s * s) + math.atanh(E * s) / E)
area = np.array([A * A * math.radians(.25) * (q(90 - y * .25) - q(89.75 - y * .25)) / 2 for y in range(720)])

with rasterio.open(path) as r:
    print(r.profile, r.bounds, r.descriptions[0], r.descriptions[-1], flush=True)
    assert r.count == 35 and '2024' in (r.descriptions[-1] or '2024')
    assert r.width == 4320 and abs(r.bounds.left + 180) < 1e-3
    a = r.read(35).astype('f8')
    ok = np.isfinite(a) & (a >= 0)
    if r.nodata is not None and np.isfinite(r.nodata):
        ok &= a != r.nodata
    top = round((90 - r.bounds.top) * 12)
full, mask = np.zeros((2160, 4320)), np.zeros((2160, 4320), bool)
full[top:top + a.shape[0]] = np.where(ok, a, 0)
mask[top:top + a.shape[0]] = ok
cell = full.reshape(720, 3, 1440, 3).sum(axis=(1, 3))
valid = mask.reshape(720, 3, 1440, 3).any(axis=(1, 3))
print('World GDP', f'{cell.sum():.4g}')
assert 1.3e14 < cell.sum() < 2.3e14
dens = cell / area[:, None]
def at(lat, lon):
    return dens[int((90 - lat) * 4), int((lon + 180) * 4)]
for n, la, lo in [('New York', 40.7, -73.9), ('Praha', 50.08, 14.43), ('Male', 4.17, 73.51), ('Delhi', 28.6, 77.2),
                  ('Kinshasa', -4.35, 15.3), ('Tokyo', 35.7, 139.7), ('Vysocina', 49.4, 15.6)]:
    print(n, f'{at(la, lo) / 1e6:.2f} M$/km2')
box = (slice(330, 364), slice(1008, 1017))
print('Maldives GDP', f'{cell[box].sum():.4g}')
top5 = np.argsort(dens.ravel())[::-1][:12]
print('Top', [(90 - (i // 1440 + .5) * .25, -180 + (i % 1440 + .5) * .25, round(dens.ravel()[i] / 1e6)) for i in top5])
grid = np.floor(dens / UNIT + .5).astype(int)
print('Max', grid.max(), 'cells shown', int((grid > 0).sum()), 'populated but hidden', int(((dens > 0) & (grid == 0)).sum()))
for m in [.05, .1, .5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]:
    print(f'>= {m} M$/km2:', int((dens >= m * 1e6).sum()))
assert grid.max() < 65535
values = [[int(v) if o else None for v, o in zip(*row)] for row in zip(grid, valid)]
data = dict(width=1440, height=720, west=-180, north=90, stepDegrees=0.25,
            order='row-major north to south, west to east', nodata=65535,
            units=f'{UNIT} international dollars (PPP, 2021 prices) per km²',
            aggregation='GDP of the cell / area of the whole cell including water, rounded to integer',
            source='Kummu et al. 2025, total GDP PPP 2024, 5 arc-minutes, doi:10.5281/zenodo.18429133, CC BY 4.0', values=values)
with open(OUT, 'w') as f:
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
print(os.path.getsize(OUT), 'bytes')
