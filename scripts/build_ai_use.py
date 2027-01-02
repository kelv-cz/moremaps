"""Build data/ai-use.json: share of people aged 15-64 who use generative AI (%).

  python scripts/build_ai_use.py     (needs: pip install pycountry)

Microsoft AI Economy Institute, AI Diffusion (MIT), github.com/microsoft/ai-diffusion-report.
For a new edition change FILE and raise ?v= of ai-use.json in earth-globe-options.js.
v: values of all periods, p: the periods. Places with the same values in all periods share one
regional estimate of the source; e is the number of places that share it.
"""
import csv, json, sys, urllib.request
from collections import Counter
import pycountry

FILE = 'AI_Diffusion_Q22026_Update.csv'
URL = 'https://raw.githubusercontent.com/microsoft/ai-diffusion-report/main/data/' + FILE
CODES = {'Congo (DRC)': 'CD', 'Congo': 'CG', 'Kosovo': 'XK', 'Turkey': 'TR', 'Türkiye': 'TR', 'Russia': 'RU', 'South Korea': 'KR', 'Korea': 'KR', 'Laos': 'LA',
    "Côte d'Ivoire": 'CI', 'Ivory Coast': 'CI', 'Hong Kong SAR': 'HK', 'Palestinian Authority': 'PS', 'Niger': 'NE', 'Guinea': 'GN', 'Cape Verde': 'CV'}
raw = urllib.request.urlopen(URL, timeout=60).read()
try: text = raw.decode('utf-8-sig')
except UnicodeDecodeError: text = raw.decode('mac_roman')  # the Q2 2026 file
rows = [r for r in csv.reader(text.splitlines()) if r and r[0]]
periods = [h.replace(' AI Diffusion', '') for h in rows[0][1:]]
same, places = Counter(tuple(r[1:]) for r in rows[1:]), {}
for r in rows[1:]:
    code = CODES.get(r[0].strip())
    if not code:
        try: code = pycountry.countries.lookup(r[0].strip()).alpha_2
        except LookupError:
            found = pycountry.countries.search_fuzzy(r[0].split('(')[0].strip()); code = found[0].alpha_2; print('Guessed', r[0], '->', code, found[0].name)
    if code in places: sys.exit(f'{code} twice: {r[0]}')
    places[code] = {'v': [float(v.strip('% ')) for v in r[1:]], **({'e': same[tuple(r[1:])]} if same[tuple(r[1:])] > 2 else {})}
json.dump({'p': periods, 'c': dict(sorted(places.items()))}, open('data/ai-use.json', 'w'), separators=(',', ':'))
print(len(places), 'places,', sum('e' in p for p in places.values()), 'regional', periods)
