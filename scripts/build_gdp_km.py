"""Build data/gdp-km/X-Y.gz: GDP per km2 in 30" cells (about 1 km) for the flat map from zoom 8.

As build_gdp_fine.py, but a file holds 7.5 by 7.5 degrees: 900 rows of 900 bytes. The south
of Tyumen Oblast is corrected here too, see fix_gdp_tyumen.py.
"""
import gzip, hashlib, json, math, os, urllib.request
import numpy as np
import rasterio
from rasterio.windows import Window
from scipy.ndimage import label

NAME, MD5 = 'rast_gdpTot_1990_2024_30arcsec.tif', 'b72337b0240006226389b048a2baa141'
N, OUT, SIZE = 120, 'data/gdp-km', 7.5  # cells per degree, degrees per file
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
    # The source has the same cells, only its corner is off by a part of one: shift whole pixels.
    print('Pixels', r.width, r.height, t.c, t.f, t.a, t.e, 'offset', (t.c + 180) * N, (90 - t.f) * N)
    col = np.clip(np.arange(r.width) + round((t.c + 180) * N), 0, 360 * N - 1)
    print('Pixels per column', np.unique(np.bincount(col)))
    for y in range(0, r.height, 120):
        n = min(120, r.height - y)
        a = r.read(r.count, window=Window(0, y, r.width, n)).astype('f8')
        a = np.where(np.isfinite(a) & (a >= 0), a, 0)
        row = np.clip(y + np.arange(n) + round((90 - t.f) * N), 0, 180 * N - 1)
        for k in np.unique(row):
            fine[k] += np.bincount(col, a[row == k].sum(axis=0), 360 * N)
print('World GDP', f'{fine.sum():.4g}')
assert 1.85e14 < fine.sum() < 2.1e14
pc = np.frombuffer(gzip.open('data/gdp-per-capita-2024.gz').read(), 'u1').reshape(2160, 4320)
at = lambda la, lo: (int((90 - la) * 12), int((lo + 180) * 12))
parts, _ = label(pc == 125, np.ones((3, 3))); tyumen = parts == parts[at(57.15, 65.53)]
print('Tyumen cells', tyumen.sum()); assert tyumen.sum() == 3426 and pc[at(57.15, 65.53)] == 125
fine *= np.where(tyumen, 2 ** (-26 / 16), 1).repeat(N // 12, 0).repeat(N // 12, 1)
dens = fine / area[:, None]
for name, la, lo in [('Praha', 50.08, 14.43), ('Brno', 49.2, 16.61), ('Paris', 48.86, 2.35), ('Male', 4.17, 73.51)]:
    print(name, round(dens[int((90 - la) * N), int((lo + 180) * N)] / 1e6, 1))
code = np.where(dens >= 25000, np.clip(1 + np.floor(16 * np.log2(np.maximum(dens, 25000) / 25000)), 1, 255), 0).astype('u1')
print('Cells shown', int((code > 0).sum()), 'max', round(dens.max() / 1e6))
S = int(SIZE * N); os.makedirs(OUT, exist_ok=True); names = []; total = 0
for y in range(int(180 / SIZE)):
    for x in range(int(360 / SIZE)):
        part = code[y * S:(y + 1) * S, x * S:(x + 1) * S]
        if not part.any(): continue
        data = gzip.compress(part.tobytes(), 9, mtime=0); names.append(f'{x}-{y}'); total += len(data)
        with open(f'{OUT}/{x}-{y}.gz', 'wb') as f: f.write(data)
with open(f'{OUT}/index.json', 'w') as f: json.dump(names, f, separators=(',', ':'))
print(len(names), 'files', total, 'bytes', names)
