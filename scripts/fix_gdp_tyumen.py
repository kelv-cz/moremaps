"""Correct the south of Tyumen Oblast in the three GDP files. Run once after the builds.

The source gives it the mean of the whole oblast with the Khanty-Mansi and Yamalo-Nenets
oil and gas regions (about 170,000 dollars per person). Rosstat, 2024, without them:
1,365,511 roubles. Its neighbours have 0.038 to 0.048 dollars in the source for a
rouble of Rosstat (Sverdlovsk, Chelyabinsk, Omsk), so the south gets about 54,000.
GDP per km2 is per person times people, so it goes down by the same ratio.
"""
import gzip, json
import numpy as np
from scipy.ndimage import label
OLD, STEPS = 151, 26  # 26 steps of 1/16 octave: 169,600 -> 55,000
RATIO = 2 ** (-STEPS / 16)
def read(f, shape): return np.frombuffer(gzip.open(f).read(), 'u1').reshape(shape).copy()
def write(f, a): open(f, 'wb').write(gzip.compress(a.tobytes(), 9, mtime=0))

pc = read('data/gdp-per-capita-2024.gz', (2160, 4320))
at = lambda la, lo: (int((90 - la) * 12), int((lo + 180) * 12))
assert pc[at(57.15, 65.53)] == OLD, 'already corrected'
parts, _ = label(pc == OLD, np.ones((3, 3))); mask = parts == parts[at(57.15, 65.53)]
y, x = np.nonzero(mask); print('cells', mask.sum(), 'lat', 90 - y.max() / 12, 90 - y.min() / 12, 'lon', x.min() / 12 - 180, x.max() / 12 - 180)
assert 2000 < mask.sum() < 5000 and not mask[at(61.25, 73.4)] and not mask[at(56.84, 60.6)]
pc[mask] -= STEPS; write('data/gdp-per-capita-2024.gz', pc)

fine = mask.repeat(2, 0).repeat(2, 1)
for name in json.load(open('data/gdp-fine/index.json')):
    i, j = map(int, name.split('-')); m = fine[j * 1080:(j + 1) * 1080, i * 1080:(i + 1) * 1080]
    if not m.any(): continue
    f = f'data/gdp-fine/{name}.gz'; a = read(f, (1080, 1080)); a[m] = np.maximum(a[m].astype(int) - STEPS, 0); write(f, a); print(name)

f = 'data/gdp-2024-grid.json'; d = json.load(open(f)); part = mask.reshape(720, 3, 1440, 3).mean((1, 3)); n = 0
for r, c in zip(*np.nonzero(part)):
    v = d['values'][r][c]
    if v: d['values'][r][c] = round(v * (1 - part[r, c] * (1 - RATIO))); n += 1
json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':')); print('coarse', n)
