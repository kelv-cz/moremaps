"""Build data/electricity-countries.json: electricity of countries and where it comes from.

  python scripts/build_electricity.py     (needs: pip install pycountry)

Ember, Yearly Electricity Data (CC BY 4.0), from the copy at github.com/datasets/electricity-mix.
The newest full year of each country. People for the use per person come from
data/gdp-countries-nominal.json (GDP / GDP per person), the rest from PEOPLE.
Row: g generation (TWh), u use (TWh), c use per person (kWh), i net imports (TWh), y year,
p generation by source (TWh, see SOURCES), r growth in ten years (%).
"""
import csv, json, urllib.request
import pycountry

URL = 'https://raw.githubusercontent.com/datasets/electricity-mix/main/data/summary.csv'
SOURCES = [('coal',), ('gas',), ('other_fossil',), ('nuclear',), ('hydro',), ('wind',), ('solar',), ('bioenergy', 'other_renewables')]
# Thousands of people, for places without GDP figures.
PEOPLE = {'KP': 26500, 'CU': 9750, 'GP': 375, 'MQ': 345, 'RE': 885, 'GF': 310, 'GI': 39, 'FK': 3.7, 'PM': 5.7, 'MS': 4.4, 'SH': 5.3, 'CK': 14, 'NU': 1.9, 'EH': 600, 'AI': 15, 'VG': 39}
text = urllib.request.urlopen(URL, timeout=60).read().decode()
gdp = json.load(open('data/gdp-countries-nominal.json')); areas = {}
for r in csv.DictReader(text.splitlines()):
    if r['area_type'] == 'country' and float(r['total_generation_twh'] or 0) > 0: areas.setdefault(r['iso3_code'], {})[int(r['year'])] = r
number = lambda v: float(f'{v:.4g}')
out, missing = {}, []
for iso, years in areas.items():
    found = pycountry.countries.get(alpha_3=iso); two = 'XK' if iso in ('XKX', 'XKV') else found and found.alpha_2
    if not two: print('Unknown code', iso); continue
    y = max(years); r = years[y]; v = lambda key: float(r[key] or 0)
    people = gdp[two]['g'] * 1e6 / gdp[two]['c'] if two in gdp and gdp[two].get('c') else PEOPLE.get(two, 0) * 1000
    e = dict(g=number(v('total_generation_twh')), u=number(v('demand_twh') or v('total_generation_twh')), y=y, p=[number(sum(v(s + '_twh') for s in group)) for group in SOURCES])
    if r['net_imports_twh']: e['i'] = number(v('net_imports_twh'))
    if people: e['c'] = round(e['u'] * 1e9 / people)
    else: missing.append(two)
    old = float(years.get(y - 10, {}).get('total_generation_twh') or 0)
    if old: e['r'] = round((v('total_generation_twh') / old - 1) * 100)
    if abs(sum(e['p']) - e['g']) > .03 * e['g'] + .02: print('Sum differs', two, e)
    out[two] = e
json.dump(dict(sorted(out.items())), open('data/electricity-countries.json', 'w'), separators=(',', ':'))
years = [e['y'] for e in out.values()]
print(len(out), 'countries', {y: years.count(y) for y in sorted(set(years))}, 'TWh', round(sum(e['g'] for e in out.values())), 'without people', missing)
