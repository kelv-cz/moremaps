"""Build data/nuclear-plants.json: nuclear power plants that run or stand by.

GeoNuclearData (github.com/cristianst85/GeoNuclearData, ODbL) ends in March 2024. CHANGES brings
it to December 2026 (en.wikipedia.org/wiki/List_of_commercial_nuclear_reactors, World Nuclear
Association). Reactors that are planned, being built or closed are left out (the list of
those being built is not complete).
Plant: n name, c country, p [longitude, latitude], r reactors [unit, type, net MW, state, year];
state 1 runs, 2 stands for a long time.
"""
import collections, csv, json, math, re, unicodedata, urllib.request

URL = 'https://raw.githubusercontent.com/cristianst85/GeoNuclearData/master/data/csv/denormalized/nuclear_power_plants.csv'
STATE = {'Operational': 1, 'Suspended Operation': 2}
# Started or back in service since then (year), closed (0).
CHANGES = {
    'Vogtle-4': 2024, 'Kakrapar-4': 2024, 'Fangchenggang-4': 2024, 'Shin Hanul-2': 2024, 'Barakah-4 (Braka)': 2024, 'CAP1400-1': 2024, 'CAP1400-2': 2025,
    'Zhangzhou-1': 2025, 'Zhangzhou-2': 2025, 'Rajasthan-7': 2025, 'Sanaocun-1': 2026, 'Kalpakkam (PFBR)': 2026, 'Taipingling-1': 2026, 'Taipingling-2': 2026, 'Kursk 2-1': 2026, 'Flamanville-3': 2026, 'Changjiang-3': 2026, 'Rooppur-1': 2026,
    'Onagawa-2': 2024, 'Shimane-2': 2024, 'Kashiwazaki Kariwa-6': 2026,
    'Kursk-2': 0, 'Maanshan-1': 0, 'Maanshan-2': 0, 'Pickering-1': 0, 'Pickering-4': 0, 'Doel-1': 0, 'Doel-2': 0, 'Tihange-1': 0, 'Bilibino-2': 0, 'Bilibino-3': 0, 'Bilibino-4': 0}
rows = list(csv.DictReader(urllib.request.urlopen(URL, timeout=60).read().decode('utf-8-sig').splitlines()))
import sys
if 'names' in sys.argv:
    for r in rows:
        if re.search(sys.argv[2], r['Name'], re.I): print(r['Name'], r['CountryCode'], r['Status'], r['OperationalFrom'], r['Capacity'], r['ReactorType'], r['Latitude'], r['Longitude'])
    raise SystemExit
YEARS = {'Mochovce-3': 2023, 'Kakrapar-3': 2023, 'CEFR (China Experimental Fast Reactor)': 2011}
NAMES = {'Saeul': 'Kori and Saeul', 'Kori': 'Kori and Saeul', 'Qinshan-2': 'Qinshan', 'Leningrad 2': 'Leningrad', 'Novovoronezh 2': 'Novovoronezh', 'Lingao': 'Daya Bay and Ling Ao', 'Salem': 'Salem and Hope Creek', 'CAP1400': 'Shidao Bay', 'Shidao Bay': 'Shidao Bay',
    'Nine Mile Point': 'Nine Mile Point and FitzPatrick', 'Temelin': 'Temelín', 'Krsko': 'Krško', 'Asco': 'Ascó', 'Vandellos': 'Vandellós', 'Goesgen': 'Gösgen', 'Zaporozhye': 'Zaporizhzhia', 'Khmelnitski': 'Khmelnytskyi', 'CHASNUPP': 'Chashma', 'KANUPP': 'Karachi',
    'Armenian': 'Metsamor', 'Belarusian': 'Astravets', 'CEFR': 'CEFR, Beijing', 'Ohi': 'Ōi', 'Sanaocun': "San'ao", 'Cernavoda': 'Cernavodă', 'Kashiwazaki Kariwa': 'Kashiwazaki-Kariwa', 'Higashi Dori': 'Higashidōri', 'Donald Cook': 'D. C. Cook', 'Tokai': 'Tōkai', 'St. Alban': 'Saint-Alban', 'St. Laurent': 'Saint-Laurent'}
plain = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
changes = {plain(k): v for k, v in CHANGES.items()}; used = set(); units = []
for r in rows:
    key = plain(r['Name']); state = STATE.get(r['Status']); year = (r['OperationalFrom'] or '')[:4]
    if key in changes: used.add(key); v = changes[key]; state = 1 if v else None; year = year if v and r['Status'] in ('Operational', 'Suspended Operation') and year else str(v)
    # Cold shutdown since September 2022.
    if r['Name'].startswith('Zaporozhye') and state: state = 2
    year = YEARS.get(r['Name'], year)
    if state and r['Latitude']: units.append(dict(name=r['Name'], c=r['CountryCode'], p=(float(r['Longitude']), float(r['Latitude'])), t=r['ReactorType'], mw=int(r['Capacity'] or 0), s=state, y=int(year) if year and state < 3 else 0))
print('Not found', [k for k in CHANGES if plain(k) not in used])
km = lambda a, b: math.hypot((a[0] - b[0]) * math.cos(math.radians(a[1])), a[1] - b[1]) * 111.2
plants = []
for u in units:
    stem = re.sub(r"[\s-]*(?:[A-H]-?\d*|(?:II|III|IV|I)?[\s-]*\d+[A-Z]?|Unit \d+)$", '', re.sub(r'\s*\(.*\)$', '', u['name'])).strip() or u['name']; u['unit'] = u['name'][len(stem):].strip(' -') or ''
    for p in plants:
        if p['c'] == u['c'] and km(p['p'], u['p']) < (40 if stem in p['names'] else 4): break
    else: p = dict(c=u['c'], p=u['p'], names=[], r=[]); plants.append(p)
    p['names'].append(stem); p['r'].append(u)
out = []
for p in plants:
    name = collections.Counter(p['names']).most_common(1)[0][0]; label = NAMES.get(name, name)
    out.append(dict(n=label, c=p['c'], p=[round(v, 4) for v in p['p']], r=[[re.sub(r'\s*\(.*?\)', '', u['unit'] if len(set(p['names'])) == 1 else u['name']).strip() or u['unit'].strip('()'), u['t'], u['mw'], u['s'], u['y']] for s, u in zip(p['names'], p['r'])]))
out.sort(key=lambda p: -sum(r[2] for r in p['r'])); ids = set()
for p in out:
    base = re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', p['n']).encode('ascii', 'ignore').decode().lower()).strip('-'); i = base; n = 2
    while i in ids: i = f'{base}-{n}'; n += 1
    ids.add(i); p['id'] = i
json.dump(out, open('data/nuclear-plants.json', 'w'), ensure_ascii=False, separators=(',', ':'))
count = collections.Counter(r[3] for p in out for r in p['r'])
print(len(out), 'plants', 'with a running reactor', sum(any(r[3] == 1 for r in p['r']) for p in out), 'reactors', dict(count), 'GW', round(sum(r[2] for p in out for r in p['r'] if r[3] == 1) / 1000))
by = collections.Counter(p['c'] for p in out for r in p['r'] if r[3] == 1); print(by)
if 'list' in sys.argv:
    for p in out: print(p['c'], p['n'], p['id'], [(r[0], r[2], r[3], r[4]) for r in p['r']])
