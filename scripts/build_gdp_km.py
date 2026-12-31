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
pc = np.frombuffer(gzip.open('data/gdp-per-capita-2024.gz').read(), 'u1').reshape(2160, 4320)
at = lambda la, lo: (int((90 - la) * 12), int((lo + 180) * 12))
parts, _ = label(pc == 125, np.ones((3, 3))); tyumen = parts == parts[at(57.15, 65.53)]; del parts
print('Tyumen cells', tyumen.sum()); assert tyumen.sum() == 3426 and pc[at(57.15, 65.53)] == 125
check = [('Praha', 50.08, 14.43), ('Brno', 49.2, 16.61), ('Paris', 48.86, 2.35), ('Male', 4.17, 73.51)]
S, W = int(SIZE * N), 360 * N; os.makedirs(OUT, exist_ok=True); names = []; total = world = shown = peak = 0
with rasterio.open(path) as r:
    assert r.descriptions[-1] == 'gdp_2024'
    t = r.transform; right, down = round((t.c + 180) * N), round((90 - t.f) * N)
    # The source has the same cells, only its corner is off by a part of one: shift whole pixels.
    print('Pixels', r.width, r.height, t, 'offset', (t.c + 180) * N, (90 - t.f) * N)
    assert abs(t.a * N - 1) < 1e-4 and abs(right) <= 1
    for y in range(int(180 / SIZE)):  # one row of files at a time, the whole world does not fit in memory
        band = np.zeros((S, W), 'f4'); top, end = max(0, y * S - down), min(r.height, (y + 1) * S - down)
        if end <= top: continue
        a = r.read(r.count, window=Window(0, top, r.width, end - top)).astype('f4'); a[~(a >= 0) | ~np.isfinite(a)] = 0
        first = top + down - y * S; left = max(0, right); width = min(W - left, r.width - max(0, -right))
        band[first:first + end - top, left:left + width] = a[:, max(0, -right):max(0, -right) + width]; del a
        world += float(band.sum(dtype='f8'))
        rows = np.arange(y * S, (y + 1) * S); mask = tyumen[rows // (N // 12)].repeat(N // 12, 1); band[mask] *= 2 ** (-26 / 16)
        band /= area[rows][:, None].astype('f4')
        for name, la, lo in check:
            k = int((90 - la) * N) - y * S
            if 0 <= k < S: print(name, round(float(band[k, int((lo + 180) * N)]) / 1e6, 1))
        code = np.where(band >= 25000, np.clip(1 + np.floor(16 * np.log2(np.maximum(band, 25000) / 25000)), 1, 255), 0).astype('u1')
        shown += int((code > 0).sum()); peak = max(peak, float(band.max()))
        for x in range(int(360 / SIZE)):
            part = code[:, x * S:(x + 1) * S]
            if not part.any(): continue
            data = gzip.compress(part.tobytes(), 9, mtime=0); names.append(f'{x}-{y}'); total += len(data)
            with open(f'{OUT}/{x}-{y}.gz', 'wb') as f: f.write(data)
print('World GDP', f'{world:.4g}', 'Cells shown', shown, 'max', round(peak / 1e6))
assert 1.85e14 < world < 2.1e14
with open(f'{OUT}/index.json', 'w') as f: json.dump(names, f, separators=(',', ':'))
print(len(names), 'files', total, 'bytes')
