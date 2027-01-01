"""Build the population density files for 2025 from GHS-POP R2023A (30 arc-seconds).

data/population-density-2025-grid.json  0.25 degrees, the whole world
data/pop-fine, pop-detail, pop-km       2.5', 1' and 30" cells in gzipped squares, as the GDP files

Value = people in the cell / area of the whole cell (sea included). The squares hold one byte
for every cell, 1 + 16 * log2(density / 0.5), rounded down to the steps below, 0 = nobody.
From zoom 11 the map reads the 3" cells straight from the source (earth-globe-options.js).
"""
import gzip, json, math, os, urllib.request
import numpy as np
import rasterio
from rasterio.windows import Window

URL = 'https://jrc-ghsl.s3.amazonaws.com/ghs-pop/r2023a/4326/30asec/2025/GHS_POP_E2025_GLOBE_R2023A_4326_30ss_V1_0.tif'
STEPS = [.5, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
path = os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), 'pop.tif')
if not os.path.exists(path): urllib.request.urlretrieve(URL, path)

A, F = 6378.137, 1 / 298.257223563
E = math.sqrt(F * (2 - F))
def q(lat):
    s = math.sin(math.radians(lat))
    return (1 - E * E) * (s / (1 - E * E * s * s) + math.atanh(E * s) / E)
def areas(n):  # km2 of a cell in each row, n cells per degree
    return np.array([A * A * math.radians(1 / n) * (q(90 - y / n) - q(90 - (y + 1) / n)) / 2 for y in range(180 * n)])

N = 120
people = np.zeros((180 * N, 360 * N), 'f4')
with rasterio.open(path) as r:
    t = r.transform; print(r.width, r.height, t, r.nodata, r.dtypes)
    assert abs(t.a * N - 1) < 1e-4
    # The source has the same cells, only its corner is off by a part of one: go by the middles.
    col = np.floor((t.c + (np.arange(r.width) + .5) * t.a + 180) * N).astype(int) % (360 * N)
    for y in range(0, r.height, 600):
        n = min(600, r.height - y)
        a = r.read(1, window=Window(0, y, r.width, n)).astype('f8'); a[~(a > 0) | ~np.isfinite(a)] = 0
        row = np.floor((90 - (t.f + (y + np.arange(n) + .5) * t.e)) * N).astype(int)
        for k, line in zip(row, a): people[k] += np.bincount(col, line, 360 * N).astype('f4')
world = people.sum(dtype='f8'); print('World population', round(world)); assert 7.9e9 < world < 8.5e9

def coarser(n):
    b = N // n
    return people.reshape(180 * n, b, 360 * n, b).sum((1, 3), dtype='f8') if b > 1 else people

def quarter():
    return people.reshape(720, 30, 1440, 30).sum((1, 3), dtype='f8')
area = np.array([A * A * math.radians(.25) * (q(90 - y / 4) - q(89.75 - y / 4)) / 2 for y in range(720)])
count = quarter(); dens = count / area[:, None]
values = [[int(v + .5) if c > 0 else None for v, c in zip(d, k)] for d, k in zip(dens, count)]
with open('data/population-density-2025-grid.json', 'w') as f:
    json.dump(dict(width=1440, height=720, west=-180, north=90, stepDegrees=.25, order='row-major north to south, west to east',
        nodata=65535, units='people/km²', aggregation='people in the cell / area of the whole cell including water, rounded to integer',
        source='GHS-POP R2023A, 2025, 30 arc-seconds (European Commission, JRC), CC BY 4.0', values=values), f, ensure_ascii=False, separators=(',', ':'))
print('0.25 max', dens.max())

codes = [1 + math.floor(16 * math.log2(s / .5) + 1e-9) for s in STEPS]
# The middle of a byte stands for the value, so a step is safe when its byte lies fully above it.
codes = [c if .5 * 2 ** ((c - .5) / 16) >= s else c + 1 for c, s in zip(codes, STEPS)]; codes = np.array([0] + codes, 'u1'); print(codes)
for name, n, size in [('fine', 24, 45), ('detail', 60, 15), ('km', 120, 7.5)]:
    out = 'data/pop-' + name; os.makedirs(out, exist_ok=True)
    d = coarser(n) / areas(n)[:, None].astype('f4'); code = codes[np.searchsorted(STEPS, d, 'right')]; s = int(size * n)
    for label, la, lo in [('Praha', 50.08, 14.43), ('Dhaka', 23.72, 90.41), ('Paris', 48.86, 2.35), ('Male', 4.17, 73.51)]:
        print(label, round(float(d[int((90 - la) * n), int((lo + 180) * n)])), end=' ')
    names = []; total = 0
    for y in range(180 * n // s):
        for x in range(360 * n // s):
            part = code[y * s:(y + 1) * s, x * s:(x + 1) * s]
            if not part.any(): continue
            data = gzip.compress(part.tobytes(), 9, mtime=0); names.append(f'{x}-{y}'); total += len(data)
            with open(f'{out}/{x}-{y}.gz', 'wb') as f: f.write(data)
    with open(out + '/index.json', 'w') as f: json.dump(names, f, separators=(',', ':'))
    print(name, len(names), 'files', total, 'bytes', 'cells', int((code > 0).sum()))
    del d, code
