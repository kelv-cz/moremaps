"""Build data/unesco.json.gz: the World Heritage List of UNESCO (data.unesco.org, CC BY-SA 4.0).

Descriptions are shortened to their first sentences, about 300 letters. A site of several parts
stands at the part nearest to their middle.
Row: id, name, longitude, latitude, category (0 cultural, 1 natural, 2 mixed), year, countries,
hectares, parts, in danger (1), description.
"""
import gzip, html, json, math, re, urllib.request

URL = 'https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/exports/json'
data = json.load(urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'moremaps-build'}), timeout=300))
clean = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()
def short(text, aim=300):
    out = ''
    # A full stop after an initial or an abbreviation does not end a sentence.
    for part in re.split(r'(?<=[a-z0-9)”"’]{2}[.!?])\s+(?=[A-Z“"])', text):
        if out and len(out) + len(part) > aim: break
        out = (out + ' ' + part).strip()
    return out if len(out) <= 430 else out[:400].rsplit(' ', 1)[0].rstrip(',;:–- ') + '…'
# The source has no place for these two: one of their parts (Ypres, Conques).
PLACES = {1567: (2.8917, 50.852), 868: (2.3977, 44.5997)}
rows, lost = [], []
for d in data:
    if d.get('date_end'): continue
    try: parts = [(float(c['longitude']), float(c['latitude'])) for c in json.loads(d.get('components_list') or '[]') if c.get('longitude') is not None and c.get('latitude') is not None]
    except ValueError: parts = []
    parts = [p for p in parts if p != (0, 0)]
    at = d.get('geo_point_2d'); at = (at['lon'], at['lat']) if at else None
    if not at and parts: at = tuple(sum(p[i] for p in parts) / len(parts) for i in (0, 1))
    at = at or PLACES.get(int(d['id_no']))
    if not at: lost.append(d['name_en']); continue
    if len(parts) > 1: at = min(parts, key=lambda p: math.hypot((p[0] - at[0]) * math.cos(math.radians(at[1])), p[1] - at[1]))
    states = d.get('states_names') or []; states = states if isinstance(states, list) else [s.strip() for s in states.split(',')]
    rows.append([int(d['id_no']), clean(d['name_en']), round(at[0], 4), round(at[1], 4), ['Cultural', 'Natural', 'Mixed'].index(d['category']), int(str(d['date_inscribed'])[:4]),
        ', '.join(states) if d.get('iso_codes') else '', round(d.get('area_hectares') or 0, 1), max(1, len(parts) or d.get('components_count') or 1), int(str(d.get('danger')).lower() == 'true'), short(clean(d.get('short_description_en') or d.get('description_en')))])
rows.sort()
print(len(rows), 'sites', 'without a place', lost, 'no text', [r[1] for r in rows if not r[10]])
assert len(rows) > 1240
lengths = sorted(len(r[10]) for r in rows); print('text', lengths[0], lengths[len(rows) // 2], lengths[-1])
for r in rows:
    if r[0] in (617, 668, 274, 154, 1, 1622, 1557, 148, 1467): print(r)
with open('data/unesco.json.gz', 'wb') as f: f.write(gzip.compress(json.dumps(rows, ensure_ascii=False, separators=(',', ':')).encode(), 9, mtime=0))
