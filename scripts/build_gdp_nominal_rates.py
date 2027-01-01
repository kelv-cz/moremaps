"""Build earth-gdp-nominal-rates.js: nominal dollars for one PPP dollar, 5' cells.

Kummu et al. have GDP inside countries in purchasing power parity only. The nominal layer
converts them so that the people of every country have its nominal GDP per person on
average (2025, build_gdp_countries.py). Countries of up to 150 cells have just that value,
because the cells of the source mix them with their neighbours (Singapore, Gaza).
2160 rows of 4320 bytes from 90 N and 180 W: 128 + round(16 * log2(rate)), 0 is no data.

Regions outside the European Union are compared with the reported ones of DOSE 2.18 (doi:
10.5281/zenodo.24525752, CC BY 4.0), 2016 or newer. Where the source is off by 10% or more
on average (Egypt: Cairo below the mean), all regions of the country follow DOSE, elsewhere
only those off by more than 35%. Not Tyumen: DOSE has it with its oil and gas regions.

In the European Union the source is off in places (Bratislava 30% above Vienna), so every
NUTS 3 region gets its official value: GDP per person of the country, 2025, times region /
country in the newest year that Eurostat has for all its regions (nama_10r_3gdp, EUR_HAB).

Arguments: a JSON list of countries [{"n": name, "c": ISO code, "i": ISO 3 code, "g": GeoJSON geometry}],
made from Natural Earth 1:10m (npm world-atlas); gdp.json and nuts3.geojson of Eurostat;
the folder dose. The workflows on the branch gdp-eu fetch the last three. The file is in the root, as JavaScript,
because these go out with the code.
"""
import base64, gzip, json, sys
import numpy as np
import pandas as pd
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

SAME = {'Somaliland': 'SO', 'Kosovo': 'XK', 'N. Cyprus': 'CY', 'Dhekelia': 'CY', 'Akrotiri': 'CY', 'Cyprus U.N. Buffer Zone': 'CY', 'Siachen Glacier': 'IN', 'Baikonur': 'KZ', 'USNB Guantanamo Bay': 'CU',
        'GI': 'GB', 'JE': 'GB', 'GG': 'GB', 'FK': 'GB', 'SH': 'GB', 'VA': 'IT', 'AX': 'FI', 'PM': 'FR', 'BL': 'FR', 'WF': 'PF', 'MS': 'KN', 'AI': 'KN', 'VG': 'US', 'CK': 'NZ', 'NU': 'NZ', 'NF': 'AU', 'EH': 'MA'}
nominal = json.load(open('data/gdp-countries-nominal.json'))
nominal['KP'] = {'c': 1281}  # Bank of Korea, 2025: GDP of 47.2 trillion won, 25.9 million people, 1,422 won for a dollar
person = 250 * 2 ** ((np.frombuffer(gzip.open('data/gdp-per-capita-2024.gz').read(), 'u1').reshape(2160, 4320) - .5) / 16)
# GDP per km2 in the cells, from the fine files (0.5 * 2 ** ((code - 0.5) / 16), 0 is none).
fine = np.zeros((4320, 8640))
for name in json.load(open('data/gdp-fine/index.json')):
    x, y = (int(n) * 1080 for n in name.split('-')); tile = np.frombuffer(gzip.open(f'data/gdp-fine/{name}.gz').read(), 'u1').reshape(1080, 1080).astype(float)
    fine[y:y + 1080, x:x + 1080] = np.where(tile > 0, .5 * 2 ** ((tile - .5) / 16), 0)
grid = fine.reshape(2160, 2, 4320, 2).mean((1, 3))
grid *= np.cos(np.radians(90 - (np.arange(2160) + .5) / 12))[:, None]

image = Image.new('I', (4320, 2160)); draw = ImageDraw.Draw(image); codes = ['']
xy = lambda ring: [((x + 180) * 12 - .5, (90 - y) * 12 - .5) for x, y in ring]
for f in sorted(json.load(open(sys.argv[1])), key=lambda f: -len(json.dumps(f['g']))):
    code = SAME.get(f['n'], SAME.get(f['c'], f['c']))
    if code not in nominal: continue
    if code not in codes: codes.append(code)
    for polygon in [f['g']['coordinates']] if f['g']['type'] == 'Polygon' else f['g']['coordinates']:
        draw.polygon(xy(polygon[0]), fill=codes.index(code))
        # Countries inside others (Lesotho) are smaller and come later.
country = np.array(image)
country = country[tuple(distance_transform_edt(country == 0, return_distances=False, return_indices=True))]

people = grid / person; money = person.copy()  # in PPP until the countries are converted

# Regions as reported.
ids = json.load(open(sys.argv[4] + '/ids.json')); areas = np.frombuffer(gzip.open(sys.argv[4] + '/raster.gz').read(), 'u2').reshape(2160, 4320)
dose = pd.read_csv(sys.argv[4] + '/dose.csv.gz', low_memory=False); dose = dose[dose.grp_pc_usd.notna() & dose['pop'].notna()]
count = np.bincount(areas.ravel(), people.ravel(), len(ids) + 1); mean = np.bincount(areas.ravel(), grid.ravel(), len(ids) + 1) / np.maximum(count, 1e-9)
EU = 'AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE'.split()
two = {c['i']: c['c'] for c in json.load(open(sys.argv[1])) if c.get('i')}; done = np.zeros(country.shape, bool)
for name, rows in dose.groupby('GID_0'):
    if name in EU: continue
    size = rows.groupby('year').size(); year = size[size >= .9 * size.max()].index.max()
    rows = rows[(rows.year == year) & rows.GID_1.isin(ids)]; area = np.array([ids.index(x) + 1 for x in rows.GID_1], int)
    rows, area = rows[count[area] > 0], area[count[area] > 0]
    if year < 2016 or len(rows) < 2: continue
    weight = rows['pop'].values; ours = mean[area] / np.average(mean[area], weights=weight); theirs = rows.grp_pc_usd.values / np.average(rows.grp_pc_usd, weights=weight)
    off = np.abs(np.log(theirs / ours)); bad = (off > .3) & (rows.region != 'Tyumen').values
    if bad.sum() > 1 and np.average(off, weights=weight) >= .1: bad = np.ones(len(rows), bool)
    if bad.all() and count[area].sum() > .9 * people[country == codes.index(two[name])].sum():
        # The whole country is reported: its own values, scaled to the nominal GDP per person.
        here = country == codes.index(two[name]); done |= here; table = np.zeros(len(ids) + 1); table[area] = theirs * nominal[two[name]]['c']
        near = distance_transform_edt((table[areas] == 0) | ~here, return_distances=False, return_indices=True); money[here] = table[areas][tuple(near)][here]
    else:
        for a, x in zip(area[bad], (theirs / ours)[bad]): money[areas == a] *= x
    if bad.any(): print('DOSE', name, year, f'{bad.sum()} of {len(rows)}', '' if bad.all() else list(rows.region[bad]))

for i, code in enumerate(codes):
    if not i: continue
    here = country == i; n = people[here].sum()
    if done[here].any(): continue
    if here.sum() <= 150 or code == 'KP': money[here] = nominal[code]['c']
    else: money[here] *= nominal[code]['c'] / ((people[here] * money[here]).sum() / n if n else money[here].mean())

# The regions of the European Union.
data = json.load(open(sys.argv[2])); place, years = (data['dimension'][k]['category']['index'] for k in ('geo', 'time'))
value = lambda code, year: data['value'].get(str(place[code] * len(years) + years[year])) if code in place else None
regions = [f for f in json.load(open(sys.argv[3]))['features'] if f['properties']['EU_STAT'] == 'T']
SIZE = 4  # fine cells in a cell, so that small regions keep their true shape
for nuts in sorted({f['properties']['CNTR_CODE'] for f in regions}):
    code = {'EL': 'GR'}.get(nuts, nuts); here = country == codes.index(code)
    mine = [f for f in regions if f['properties']['CNTR_CODE'] == nuts]
    year = max(y for y in years if value(nuts, y) and all(value(f['properties']['NUTS_ID'], y) for f in mine))
    image = Image.new('I', (4320 * SIZE, 2160 * SIZE)); draw = ImageDraw.Draw(image); boxes = []
    for i, f in enumerate(mine, 1):
        for polygon in [f['geometry']['coordinates']] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates']:
            points = [((x + 180) * 12 * SIZE - .5, (90 - y) * 12 * SIZE - .5) for x, y in polygon[0]]
            area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:])))
            boxes.append((area, i, points))
    for _, i, points in sorted(boxes, reverse=True, key=lambda b: b[0]): draw.polygon(points, fill=i)
    # The region with most of the cell; cells on the coast take the nearest one.
    fine = np.array(image).reshape(2160, SIZE, 4320, SIZE).transpose(0, 2, 1, 3).reshape(2160, 4320, -1)
    region = np.zeros((2160, 4320), int); rows, cols = np.nonzero(fine.any(2))
    for y, x in zip(rows, cols): c = np.bincount(fine[y, x]); c[0] = 0; region[y, x] = c.argmax()
    lost = [f['properties']['NUTS_NAME'] for i, f in enumerate(mine, 1) if not (region == i).any()]
    region = region[tuple(distance_transform_edt(region == 0, return_distances=False, return_indices=True))]
    table = np.array([1] + [nominal[code]['c'] * value(f['properties']['NUTS_ID'], year) / value(nuts, year) for f in mine])
    money[here] = table[region[here]]
    for f, v in zip(mine, table[1:]):
        if nuts in ('CZ', 'SK') or f['properties']['NUTS_ID'] in ('AT130', 'HU110', 'PL911', 'DE212', 'DE300', 'DE600', 'FR101', 'ITC4C'): print('EU', f['properties']['NUTS_NAME'], round(v))
    print('EU', nuts, year, len(mine), 'regions, not shown:', lost)

# Steps of 1/16 octave. One next to a break of the legend goes to the side of the true value
# (30,000 is 29,900 in the layer). The shade, GDP per km2, moves by the same number of steps.
before = np.frombuffer(gzip.open('data/gdp-per-capita-2024.gz').read(), 'u1').reshape(2160, 4320).astype(int)
target = np.clip(1 + np.floor(16 * np.log2(money / 250)), 1, 255).astype(int)
shown = lambda code: np.searchsorted([2500, 6000, 15000, 29900, 60000], 250 * 2 ** ((code - .5) / 16), 'right')
band = np.searchsorted([2500, 6000, 15000, 30000, 60000], money, 'right')
target += band - shown(target); assert (shown(target) == band).all()
out = np.clip(128 + target - before, 1, 255).astype('u1')
packed = base64.b64encode(gzip.compress(out.tobytes(), 9, mtime=0)).decode()
open('earth-gdp-nominal-rates.js', 'w').write('/* Nominal dollars for one PPP dollar: scripts/build_gdp_nominal_rates.py */\nself.rmGdpNominalRates="' + packed + '";\n')
at = lambda la, lo: codes[country[int((90 - la) * 12), int((lo + 180) * 12)]]
print(len(packed), at(50, 14.4), at(-29.5, 28.2), at(41.9, 12.5), at(39, 125.7), at(28.6, 77.2), at(1.35, 103.8), at(22.3, 114.2), at(23.7, 121))
