#!/usr/bin/env python3
"""Colour classes of the Physiography layer.

Landform of each region: read by hand from its name and description (HAND below).
Dryness and cold: share of Koeppen climate zones inside the region (data of the Climate Zones layer).
Prints the RM table used in earth-globe-options.js.
usage: build_physiography_colors.py physiography.geojson climate-world.json.gz
"""
import collections, gzip, json, sys
from shapely.geometry import shape, Polygon, Point
from shapely.strtree import STRtree

# M mountains, H hills and uplands, P plateaus, L plains and lowlands, B basins, valleys and deltas, D deserts,
# I ice, K lakes. L and B become desert, dry plain or tundra by climate, except river valleys marked b.
HAND = {
'M': '''d3 d7 d12 d14 d28 d29 d30 d32
2 5 6 14 16 17 19 24 25 27 28 32 34 38 42 46 49 54 58 67 68 70 72 73 75 79 80 81 95 96 99 105 106 110 113 114 116 123 129 130 131
136 137 147 150 152 155 167 182 183 185 186 189 191 192 204 207 211 212 214 220 221 222 227 231 233 236 239 241 258 263 264 265 266
275 280 281 284 292 293 296 306 307 312 314 316 317 318 323 330 334 336 339 340 342 343 346 347 349 352 355 357 359 362 366 368 369
374 376 383 385 386 387 388 389 391 392 394 395 396 399 402 405 407 409 410 411 412 414 420 423 426 431 433 436 438 440 441 442 443
444 448 449 460 461 462 466 469 470 472 478 486 210 196 74 53''',
'H': '''d9 d11 d22 d37 d45
4 7 23 35 40 41 47 48 52 55 56 59 62 63 69 84 87 91 115 132 134 139 144 146 148 151 153 159 173 174 175 181 184 190 195 202 213 215
217 224 225 235 238 257 267 272 273 277 287 289 297 298 305 308 315 319 327 328 332 337 341 348 356 358 370 375 377 380 382 384 390 401
403 406 408 413 428 437 447 456 458 464 473 255 206 205 381 143 435 112''',
'P': '''d16 d42 d48 d52 d59
3 9 13 15 26 31 39 43 51 61 82 83 85 97 108 109 120 124 127 133 140 142 154 176 180 188 194 200 209 226 234 259 260 274 278 286 295
303 322 324 344 345 371 398 404 429 430 454 479 481 482 483 485 487 30 18 216''',
'L': '''d5 d13 d15 d21 d23 d34 d38 d49 d56
10 11 21 22 29 36 37 44 45 50 64 66 76 78 88 90 93 98 100 101 102 103 104 107 118 119 121 122 128 138 141 160 161 165 166 169 177 178
179 187 219 223 230 240 261 262 268 283 285 294 304 311 313 326 329 335 338 350 365 373 378 393 397 400 419 421 451 452 465 467 468
475 484 290 229''',
'B': '''d46
12 20 65 71 77 86 89 111 126 149 158 163 193 201 208 218 232 237 256 269 270 276 288 291 325 331 333 360 361 372 379 416 427 445
450 453 455 463 474 476 477 367 424 145 309''',
'b': '''57 92 156 157 162 198 199 203 228 279 282 299 300 301 302 351 439 457 459''',
'D': '''d44 d47
8 33 94 117 125 135 172 197 310 320 321 354 363 415 418 422 425 434 446 471 480''',
'I': '''d17 d57 271 364''',
'K': '''60 164 168 170 171 242 243 244 245 246 247 248 249 250 251 252 253 254 353 417 432''',
}
ZONES = 'Af Am Aw BWh BWk BSh BSk Csa Csb Csc Cwa Cwb Cwc Cfa Cfb Cfc Dsa Dsb Dsc Dsd Dwa Dwb Dwc Dwd Dfa Dfb Dfc Dfd ET EF'.split()
ORDER = 'MHPLBSDTIK'

kinds = {}
for kind, text in HAND.items():
    for i in text.split():
        i = i if i[0] == 'd' else 'p' + i
        assert i not in kinds, (i, kinds.get(i), kind)
        kinds[i] = kind

regions = json.load(open(sys.argv[1]))['features']
shapes = {f['properties']['id']: shape(f['geometry']).buffer(0) for f in regions}
names = {f['properties']['id']: f['properties']['name'] for f in regions}
missing, extra = set(shapes) - set(kinds), set(kinds) - set(shapes)
assert not missing and not extra, (sorted((i, names[i]) for i in missing), extra)

climate = json.loads(gzip.open(sys.argv[2]).read())
scale = climate['scale']
def ring(flat):
    x = y = 0; out = []
    for n in range(0, len(flat), 2):
        x += flat[n]; y += flat[n + 1]; out.append((x / scale, y / scale))
    return out
polys, zone = [], []
for f in climate['features']:
    g = f['geometry']
    for p in [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']:
        rings = [ring(r) for r in p]
        polys.append(Polygon(rings[0], [r for r in rings[1:] if len(r) > 3]).buffer(0)); zone.append(ZONES[f["properties"]["k"] - 1])
tree = STRtree(polys)
share = {}
for i, s in shapes.items():
    c = collections.Counter()
    for n in tree.query(s):
        c[zone[n]] += s.intersection(polys[n]).area
    total = sum(c.values()) or 1
    share[i] = {k: v / total for k, v in c.items()}
part = lambda i, start: sum(v for k, v in share[i].items() if k.startswith(start))

final = {}
for i, k in kinds.items():
    if k in 'KDI': pass
    elif part(i, 'EF') > .5: k = 'I'
    elif k == 'b': k = 'B'
    elif k in 'LB':
        if part(i, 'BW') > .5: k = 'D'
        elif part(i, 'ET') > .35: k = 'T'
        elif part(i, 'B') > .5: k = 'S'
    final[i] = k

# Three shades of a class keep neighbours apart.
ids = list(shapes); near = STRtree([shapes[i] for i in ids]); shade = {}
for i in sorted(ids, key=lambda i: -shapes[i].area):
    used = collections.Counter()
    for n in near.query(shapes[i].buffer(.15)):
        j = ids[n]
        if j in shade and final[j] == final[i] and shapes[j].distance(shapes[i]) < .1:
            used[shade[j]] += shapes[i].buffer(.1).intersection(shapes[j]).area
    shade[i] = min(range(3), key=lambda s: (used[s], s))
for k in ORDER:
    print('  ' + k + ':[' + ','.join("'" + ' '.join(i[1:] if i[0] == 'p' else i for i in ids if final[i] == k and shade[i] == s) + "'" for s in range(3)) + '],')
for k in ORDER:
    print(k, sum(v == k for v in final.values()), ', '.join(names[i] for i in ids if final[i] == k), file=sys.stderr)
