"""Build data/population-density-2020-grid.json.

Value = people in the 0.25 degree cell / area of the whole cell (sea included).
A mean of land-only densities would paint a 2 km2 atoll over 770 km2 of ocean.
"""
import glob, hashlib, json, math, os, urllib.request, zipfile
import numpy as np
import rasterio
from rasterio.windows import Window

RECORD = 'https://zenodo.org/api/records/22306619'
OUT = 'data/population-density-2020-grid.json'
work = os.environ.get('RUNNER_TEMP', '/tmp') + '/gpw'
os.makedirs(work, exist_ok=True)

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'moremaps-build'}), timeout=120)

record = json.load(get(RECORD))
print(record['metadata'].get('title'), record['metadata'].get('license'), flush=True)
for f in record['files']:
    print(f['key'], f['size'], f['checksum'], flush=True)
for f in record['files']:
    if not f['key'].lower().endswith(('.zip', '.tif')):
        continue
    path = os.path.join(work, os.path.basename(f['key']))
    md5 = hashlib.md5()
    with get(f['links']['self']) as src, open(path, 'wb') as dst:
        while block := src.read(1 << 20):
            md5.update(block); dst.write(block)
    assert f['checksum'] == 'md5:' + md5.hexdigest(), 'checksum'
    if path.endswith('.zip'):
        with zipfile.ZipFile(path) as z:
            print(z.namelist())
            for n in z.namelist():
                if n.lower().endswith('.tif'):
                    with z.open(n) as s, open(os.path.join(work, os.path.basename(n)), 'wb') as d:
                        while block := s.read(1 << 20):
                            d.write(block)
tifs = [t for t in glob.glob(work + '/*.tif') if 'population_count' in t.replace('-', '_') and '2020' in t]
assert len(tifs) == 1, tifs

A, F = 6378.137, 1 / 298.257223563
E = math.sqrt(F * (2 - F))
def q(lat):
    s = math.sin(math.radians(lat))
    return (1 - E * E) * (s / (1 - E * E * s * s) + math.atanh(E * s) / E)
def area(north, south):  # km2 of a 0.25 degree cell on WGS84
    return A * A * math.radians(0.25) * (q(north) - q(south)) / 2

rows, total, exact = [], 0.0, np.full((720, 1440), np.nan)
with rasterio.open(tifs[0]) as r:
    print(r.profile, r.bounds)
    assert (r.width, r.height) == (43200, 21600)
    assert abs(r.bounds.left + 180) < 1e-6 and abs(r.bounds.top - 90) < 1e-6
    for y in range(720):
        a = r.read(1, window=Window(0, y * 30, 43200, 30)).astype('f8')
        ok = np.isfinite(a) & (a >= 0)
        a = np.where(ok, a, 0).reshape(30, 1440, 30).sum(axis=(0, 2))
        valid = ok.reshape(30, 1440, 30).any(axis=(0, 2))
        total += a.sum()
        exact[y] = np.where(valid, a / area(90 - y * .25, 89.75 - y * .25), np.nan)
print('World population', round(total))
assert 7.4e9 < total < 8.2e9
m = exact[330:364, 1008:1017]
people = sum(np.nansum(exact[y, 1008:1017]) * area(90 - y * .25, 89.75 - y * .25) for y in range(330, 364))
print('Maldives people', round(people), 'max density', np.nanmax(m))
assert 3e5 < people < 8e5
values = [[None if math.isnan(v) else int(math.floor(v + .5)) for v in row] for row in exact]
print('Max', np.nanmax(exact), 'populated cells rounded to 0:', int(((exact > 0) & (exact < .5)).sum()))
data = dict(width=1440, height=720, west=-180, north=90, stepDegrees=0.25,
            order='row-major north to south, west to east', nodata=65535, units='people/km²',
            aggregation='people in the cell / area of the whole cell including water, rounded to integer',
            source='GPW v4.11 population count 2020 (CIESIN, doi:10.7927/H4JW8BX5), 30 arc-seconds', values=values)
with open(OUT, 'w') as f:
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
print(os.path.getsize(OUT), 'bytes')
