"""Build data/gdp-per-capita-2024.gz: GDP per person (PPP, 2024) by region, 5' cells.

Source: Kummu et al. 2025, doi:10.5281/zenodo.18429133, CC BY 4.0. 2160 rows of 4320
bytes from 90 N and 180 W: 1 + floor(16 * log2(dollars / 250)), 1 to 255. Cells without
a value take the nearest one, because small islands and coasts are missing there.
The source also has districts, but those are modelled and jump inside large cities.
"""
import gzip, hashlib, os, urllib.request
import numpy as np
import rasterio
from scipy.ndimage import distance_transform_edt

NAME, MD5 = 'rast_adm1_gdp_perCapita_1990_2024.tif', 'e6b3ab82e8855f01dd02dc9a268969a7'
path = os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), NAME); md5 = hashlib.md5()
req = urllib.request.Request(f'https://zenodo.org/records/18429133/files/{NAME}?download=1', headers={'User-Agent': 'moremaps-build'})
with urllib.request.urlopen(req, timeout=300) as src, open(path, 'wb') as dst:
    while block := src.read(1 << 20):
        md5.update(block); dst.write(block)
assert md5.hexdigest() == MD5
with rasterio.open(path) as r:
    print(r.shape, r.bounds, r.transform, r.count, r.descriptions[-1], r.nodata)
    assert '2024' in (r.descriptions[-1] or '') and r.count == 35
    a = r.read(r.count).astype('f8'); t = r.transform
    if r.nodata is not None: a[a == r.nodata] = np.nan
full = np.full((2160, 4320), np.nan)
rows = np.floor((90 - (t.f + (np.arange(a.shape[0]) + .5) * t.e)) * 12).astype(int)
cols = np.floor((t.c + (np.arange(a.shape[1]) + .5) * t.a + 180) * 12).astype(int)
ok = (rows >= 0) & (rows < 2160); okc = (cols >= 0) & (cols < 4320)
full[np.ix_(rows[ok], cols[okc])] = a[np.ix_(ok, okc)]
bad = ~(full > 0); print('Cells with a value', int((~bad).sum()))
near = distance_transform_edt(bad, return_distances=False, return_indices=True); full = full[tuple(near)]
for n, la, lo in [('Tanta', 30.8, 31), ('Cairo', 30.05, 31.24), ('Brno', 49.2, 16.6), ('Praha', 50.08, 14.43), ('Munich', 48.13, 11.57), ('Paris', 48.86, 2.35),
                  ('Lviv', 49.84, 24.03), ('Warsaw', 52.23, 21.01), ('Delhi', 28.6, 77.2), ('Patna', 25.6, 85.1), ('Shanghai', 31.23, 121.47), ('Lagos', 6.5, 3.35), ('New York', 40.7, -73.9), ('Male', 4.17, 73.51), ('Istanbul', 41.01, 28.95)]:
    print('Value', n, round(full[int((90 - la) * 12), int((lo + 180) * 12)]))
print('Quantiles', np.round(np.quantile(full[~bad], [0, .05, .25, .5, .75, .95, 1])))
code = np.clip(1 + np.floor(16 * np.log2(full / 250)), 1, 255).astype('u1')
with open('data/gdp-per-capita-2024.gz', 'wb') as f: f.write(gzip.compress(code.tobytes(), 9, mtime=0))
print('Value bytes', os.path.getsize('data/gdp-per-capita-2024.gz'))
