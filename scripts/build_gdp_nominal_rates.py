"""Build earth-gdp-nominal-rates.js: nominal dollars for one PPP dollar, 5' cells.

Kummu et al. have GDP inside countries in purchasing power parity only. The nominal layer
multiplies them by nominal GDP / GDP in PPP of the country, 2025, from the two files of
build_gdp_countries.py. Differences inside a country therefore stay as in the source.
2160 rows of 4320 bytes from 90 N and 180 W: 128 + round(16 * log2(rate)), 0 is no data.
Countries without GDP in PPP: nominal GDP per person / that of Kummu et al.

Argument: a JSON list of countries [{"n": name, "c": ISO code, "g": GeoJSON geometry}],
made from Natural Earth 1:10m (npm world-atlas). The file is in the root, as JavaScript,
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
packed = base64.b64encode(gzip.compress(out.tobytes(), 9, mtime=0)).decode()
open('earth-gdp-nominal-rates.js', 'w').write('/* Nominal dollars for one PPP dollar: scripts/build_gdp_nominal_rates.py */\nself.rmGdpNominalRates="' + packed + '";\n')
at = lambda la, lo: codes[country[int((90 - la) * 12), int((lo + 180) * 12)]]
print(len(packed), at(50, 14.4), at(-29.5, 28.2), at(41.9, 12.5), at(39, 125.7), at(28.6, 77.2), at(1.35, 103.8), at(22.3, 114.2), at(23.7, 121))
