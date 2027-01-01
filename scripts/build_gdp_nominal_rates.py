"""Build earth-gdp-nominal-rates.js: nominal dollars for one PPP dollar, 5' cells.

Kummu et al. have GDP inside countries in purchasing power parity only. The nominal layer
multiplies them by nominal GDP / GDP in PPP of the country, 2025, from the two files of
build_gdp_countries.py. Differences inside a country therefore stay as in the source.
2160 rows of 4320 bytes from 90 N and 180 W: 128 + round(16 * log2(rate)), 0 is no data.
Countries without GDP in PPP: nominal GDP per person / that of Kummu et al.

In the European Union the source is off in places (Bratislava 30% above Vienna), so every
NUTS 3 region gets its official value: GDP per person of the country, 2025, times region /
country in the newest year that Eurostat has for all its regions (nama_10r_3gdp, EUR_HAB).

Arguments: a JSON list of countries [{"n": name, "c": ISO code, "g": GeoJSON geometry}],
made from Natural Earth 1:10m (npm world-atlas); gdp.json and nuts3.geojson of Eurostat,
which the workflow on the branch gdp-eu fetches. The file is in the root, as JavaScript,
because these go out with the code.
"""
import base64, gzip, json, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

SAME = {'Somaliland': 'SO', 'Kosovo': 'XK', 'N. Cyprus': 'CY', 'Dhekelia': 'CY', 'Akrotiri': 'CY', 'Cyprus U.N. Buffer Zone': 'CY', 'Siachen Glacier': 'IN', 'Baikonur': 'KZ', 'USNB Guantanamo Bay': 'CU',
        'GI': 'GB', 'JE': 'GB', 'GG': 'GB', 'FK': 'GB', 'SH': 'GB', 'VA': 'IT', 'AX': 'FI', 'PM': 'FR', 'BL': 'FR', 'WF': 'PF', 'MS': 'KN', 'AI': 'KN', 'VG': 'US', 'CK': 'NZ', 'NU': 'NZ', 'NF': 'AU', 'EH': 'MA'}
ppp, nominal = (json.load(open(f'data/gdp-countries{x}.json')) for x in ('', '-nominal'))
person = 250 * 2 ** ((np.frombuffer(gzip.open('data/gdp-per-capita-2024.gz').read(), 'u1').reshape(2160, 4320) - .5) / 16)
grid = np.array([[v if v and v != 65535 else 0 for v in row] for row in json.load(open('data/gdp-2024-grid.json'))['values']], float).repeat(3, 0).repeat(3, 1)
grid *= np.cos(np.radians(90 - (np.arange(2160) + .5) / 12))[:, None]

image = Image.new('I', (4320, 2160)); draw = ImageDraw.Draw(image); codes = ['']
xy = lambda ring: [((x + 180) * 12 - .5, (90 - y) * 12 - .5) for x, y in ring]
for f in sorted(json.load(open(sys.argv[1])), key=lambda f: -len(json.dumps(f['g']))):
    code = SAME.get(f['n'], SAME.get(f['c'], f['c']))
    if code != 'KP' and code not in nominal: continue
    if code not in codes: codes.append(code)
    for polygon in [f['g']['coordinates']] if f['g']['type'] == 'Polygon' else f['g']['coordinates']:
        draw.polygon(xy(polygon[0]), fill=codes.index(code))
        # Countries inside others (Lesotho) are smaller and come later.
country = np.array(image)
country = country[tuple(distance_transform_edt(country == 0, return_distances=False, return_indices=True))]

out = np.zeros((2160, 4320), 'u1')
for i, code in enumerate(codes):
    if not i or code == 'KP': continue
    here = country == i; gdp = grid[here].sum(); source = gdp / (grid[here] / person[here]).sum() if gdp else person[here].mean()
    rate = nominal[code]['c'] / (ppp[code]['c'] if code in ppp else source)
    out[here] = np.clip(128 + round(16 * np.log2(rate)), 1, 255)
    print(code, f'rate {rate:.2f}', 'nominal', nominal[code]['c'], 'layer', round(source * rate), '' if code in ppp else 'no PPP')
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
    target = np.clip(1 + np.floor(16 * np.log2(table / 250)), 1, 255).astype(int)
    # A step next to a break of the legend goes to the side of the true value (30,000 is 29,900 in the layer).
    shown = lambda code: np.searchsorted([2500, 6000, 15000, 29900, 60000], 250 * 2 ** ((code - .5) / 16), 'right')
    target += np.searchsorted([2500, 6000, 15000, 30000, 60000], table, 'right') - shown(target)
    assert (shown(target)[1:] == np.searchsorted([2500, 6000, 15000, 30000, 60000], table[1:], 'right')).all()
    before = np.frombuffer(gzip.open('data/gdp-per-capita-2024.gz').read(), 'u1').reshape(2160, 4320).astype(int)
    # The shade, GDP per km2, moves by the same step.
    out[here] = np.clip(128 + target[region[here]] - before[here], 1, 255)
    for f, v in zip(mine, table[1:]):
        if nuts in ('CZ', 'SK') or f['properties']['NUTS_ID'] in ('AT130', 'HU110', 'PL911', 'DE212', 'DE300', 'DE600', 'FR101', 'ITC4C'): print('EU', f['properties']['NUTS_NAME'], round(v))
    print('EU', nuts, year, len(mine), 'regions, not shown:', lost)
packed = base64.b64encode(gzip.compress(out.tobytes(), 9, mtime=0)).decode()
open('earth-gdp-nominal-rates.js', 'w').write('/* Nominal dollars for one PPP dollar: scripts/build_gdp_nominal_rates.py */\nself.rmGdpNominalRates="' + packed + '";\n')
at = lambda la, lo: codes[country[int((90 - la) * 12), int((lo + 180) * 12)]]
print(len(packed), at(50, 14.4), at(-29.5, 28.2), at(41.9, 12.5), at(39, 125.7), at(28.6, 77.2), at(1.35, 103.8), at(22.3, 114.2), at(23.7, 121))
