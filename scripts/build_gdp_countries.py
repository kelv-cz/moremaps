"""Build data/gdp-countries.json: GDP of countries, per person, growth and sectors.

In purchasing power parity; with the argument "nominal" in current US dollars instead,
to data/gdp-countries-nominal.json.

World Bank, World Development Indicators (CC BY 4.0), the newest year of each country not
older than ten years. Countries it lacks: IMF World Economic Outlook, through DataMapper.
"""
import json, sys, time, urllib.request

NOMINAL = 'nominal' in sys.argv
TOTAL, PERSON, IMF, IMF_PERSON, OUT = ('NY.GDP.MKTP.CD', 'NY.GDP.PCAP.CD', 'NGDPD', 'NGDPDPC', 'data/gdp-countries-nominal.json') if NOMINAL else ('NY.GDP.MKTP.PP.CD', 'NY.GDP.PCAP.PP.CD', 'PPPGDP', 'PPPPC', 'data/gdp-countries.json')

def get(url):
    for attempt in range(6):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (moremaps-build)', 'Accept': 'application/json'}), timeout=120))
        except Exception as e:
            print('retry', url[:110], e); time.sleep(8 * (attempt + 1))
    raise SystemExit('no answer: ' + url)

countries = {c['id']: c for c in get('https://api.worldbank.org/v2/country?format=json&per_page=400')[1] if c['region']['id'] != 'NA'}
def series(code):
    out, page = {}, 1
    while True:
        head, rows = get(f'https://api.worldbank.org/v2/country/all/indicator/{code}?format=json&per_page=20000&date=2010:2026&page={page}')
        for r in rows or []:
            if r['value'] is not None and r['countryiso3code'] in countries: out.setdefault(r['countryiso3code'], {})[int(r['date'])] = r['value']
        if page >= head['pages']: return out
        page += 1
S = {k: series(c) for k, c in dict(g=TOTAL, c=PERSON, real='NY.GDP.MKTP.KD', a='NV.AGR.TOTL.ZS', i='NV.IND.TOTL.ZS', s='NV.SRV.TOTL.ZS').items()}
for k, v in S.items():
    years = [max(x) for x in v.values()]; print('Series', k, len(v), {y: years.count(y) for y in sorted(set(years))})
out = {}
for iso, c in countries.items():
    g, pc = S['g'].get(iso, {}), S['c'].get(iso, {})
    both = [y for y in g if y in pc and y >= 2015]
    e = {}
    if both: y = max(both); e = {'g': round(g[y] / 1e6), 'c': round(pc[y]), 'y': y}
    p = [y for y in S['a'].get(iso, {}) if y in S['i'].get(iso, {}) and y in S['s'].get(iso, {}) and y >= 2015]
    if p: y = max(p); e['p'] = [round(S[k][iso][y], 1) for k in 'ais']; e['py'] = y
    r = S['real'].get(iso, {})
    if r and max(r) - 10 in r and max(r) >= 2022: y = max(r); e['r'] = round((r[y] / r[y - 10] - 1) * 100); e['ry'] = y
    if e: out[c['iso2Code']] = e
print('World Bank', len(out), 'without GDP', [k for k, e in out.items() if 'g' not in e])
try:
    total, person = (get(f'https://www.imf.org/external/datamapper/api/v1/{k}')['values'][k] for k in (IMF, IMF_PERSON))
    iso2 = {c['id']: c['iso2Code'] for c in countries.values()} | {'TWN': 'TW', 'UVK': 'XK'}
    newest = max(e['y'] for e in out.values() if 'y' in e); print('IMF units, USA', total['USA'].get(str(newest)))
    for iso, two in iso2.items():
        if 'g' in out.get(two, {}) or iso not in total: continue
        ys = [int(y) for y in total[iso] if int(y) <= newest and y in person.get(iso, {}) and total[iso][y]]
        if ys and max(ys) >= 2015:
            y = str(max(ys)); out.setdefault(two, {}).update(g=round(total[iso][y] * 1000), c=round(person[iso][y]), y=int(y), f=1); print('IMF', two, out[two])
except (SystemExit, Exception) as e: print('IMF failed', e)
out = {k: e for k, e in sorted(out.items()) if 'g' in e}
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print('Total', len(out), 'sum', sum(e['g'] for e in out.values()) / 1e6, 'no sectors', [k for k, e in out.items() if 'p' not in e])
for k in ['US', 'CN', 'IN', 'DE', 'CZ', 'EG', 'SA', 'CH', 'ET', 'TW', 'VE', 'SG']: print('Row', k, out.get(k))
