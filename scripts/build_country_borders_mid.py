#!/usr/bin/env python3
"""Country shapes for middle zooms, between data/countries.js and the full OSM cells.

Source: land polygons in data/eez-osm (OpenStreetMap, ODbL), all cells written out as GeoJSON
with the country id and joined by mapshaper:
  mapshaper land.json -snap interval=0.0000003 -dissolve id -simplify dp planar interval=0.01 keep-shapes \\
    -filter-islands min-vertices=3 min-area=3km2 keep-shapes -clean -o mid.json format=geojson precision=0.0001
The same -simplify and -clean are then run on mid.json three more times: the first pass keeps many
extra points where lines would have crossed.
usage: build_country_borders_mid.py mid.json data/countries-mid.json.gz
Each ring is one list of differences [x0, y0, dx1, dy1, ...] in 1/SCALE degrees, without the closing point.
"""
import gzip, json, sys
SCALE = 2000
out, points = {}, 0
for f in json.load(open(sys.argv[1]))['features']:
    g = f['geometry']; polys = []
    for p in [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']:
        rings = []
        for n, r in enumerate(p):
            q = []
            for x, y in r[:-1]:
                c = (round(x * SCALE), round(y * SCALE))
                if not q or c != q[-1]: q.append(c)
            if len(q) > 1 and q[0] == q[-1]: q.pop()
            if len(q) < 3:
                if n == 0: break
                continue
            flat, a, b = [], 0, 0
            for x, y in q: flat += [x - a, y - b]; a, b = x, y
            rings.append(flat); points += len(q)
        if rings: polys.append(rings)
    out[f['properties']['id']] = polys
raw = json.dumps({'scale': SCALE, 'countries': out}, separators=(',', ':')).encode()
open(sys.argv[2], 'wb').write(gzip.compress(raw, 9, mtime=0))
print(len(out), 'countries', sum(map(len, out.values())), 'parts', points, 'points', len(raw) // 1024, 'kB raw')
