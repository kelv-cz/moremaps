"""Build data/gdp-fine/X-Y.gz: GDP per km2 in 2.5' cells for the zoomed-in flat map.

Same source and definition as build_gdp_grid.py. A file holds 45 by 45 degrees from
180 W and 90 N, 1080 rows of 1080 bytes: 0 is nothing (as in the coarse grid, below
25,000 dollars per km2), else 1 + floor(16 * log2(dollars per km2 / 25000)), up to 255.
Empty files are left out; data/gdp-fine/index.json lists the others.
"""
import gzip, hashlib, json, math, os, urllib.request
import numpy as np
import rasterio
from rasterio.windows import Window

NAME, MD5 = 'rast_gdpTot_1990_2024_30arcsec.tif', 'b72337b0240006226389b048a2baa141'
N, OUT = 24, 'data/gdp-fine'  # cells per degree
path = os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), NAME); md5 = hashlib.md5()
req = urllib.request.Request(f'https://zenodo.org/records/18429133/files/{NAME}?download=1', headers={'User-Agent': 'moremaps-build'})
with urllib.request.urlopen(req, timeout=300) as src, open(path, 'wb') as dst:
    while block := src.read(1 << 20):
        md5.update(block); dst.write(block)
assert md5.hexdigest() == MD5

A, F = 6378.137, 1 / 298.257223563
E = math.sqrt(F * (2 - F))
def q(lat):
    s = math.sin(math.radians(lat))
    return (1 - E * E) * (s / (1 - E * E * s * s) + math.atanh(E * s) / E)
area = np.array([A * A * math.radians(1 / N) * (q(90 - y / N) - q(90 - (y + 1) / N)) / 2 for y in range(180 * N)])
fine = np.zeros((180 * N, 360 * N))
with rasterio.open(path) as r:
    assert r.descriptions[-1] == 'gdp_2024'
    t = r.transform
    col = np.clip(((t.c + (np.arange(r.width) + .5) * t.a + 180) * N).astype(int), 0, 360 * N - 1)
    print('Pixels per column', np.unique(np.bincount(col)))
    for y in range(0, r.height, 120):
        n = min(120, r.height - y)
        a = r.read(r.count, window=Window(0, y, r.width, n)).astype('f8')
        a = np.where(np.isfinite(a) & (a >= 0), a, 0)
        row = ((90 - (t.f + (y + np.arange(n) + .5) * t.e)) * N).astype(int)
        for k in np.unique(row):
            fine[k] += np.bincount(col, a[row == k].sum(axis=0), 360 * N)
print('World GDP', f'{fine.sum():.4g}')
assert 1.85e14 < fine.sum() < 2.1e14
dens = fine / area[:, None]
for name, la, lo in [('Praha', 50.08, 14.43), ('Brno', 49.2, 16.61), ('Paris', 48.86, 2.35), ('Male', 4.17, 73.51)]:
    print(name, round(dens[int((90 - la) * N), int((lo + 180) * N)] / 1e6, 1))
code = np.where(dens >= 25000, np.clip(1 + np.floor(16 * np.log2(np.maximum(dens, 25000) / 25000)), 1, 255), 0).astype('u1')
print('Cells shown', int((code > 0).sum()), 'max', round(dens.max() / 1e6))
os.makedirs(OUT, exist_ok=True); names = []; total = 0
for y in range(4):
    for x in range(8):
        part = code[y * 45 * N:(y + 1) * 45 * N, x * 45 * N:(x + 1) * 45 * N]
        if not part.any(): continue
        data = gzip.compress(part.tobytes(), 9, mtime=0); names.append(f'{x}-{y}'); total += len(data)
        with open(f'{OUT}/{x}-{y}.gz', 'wb') as f: f.write(data)
with open(f'{OUT}/index.json', 'w') as f: json.dump(names, f, separators=(',', ':'))
print(len(names), 'files', total, 'bytes', names)
