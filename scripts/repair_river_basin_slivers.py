#!/usr/bin/env python3
"""Remove cartographic seam fragments without dropping mapped land.
Only transfer small, narrow supplemental components very close to a named
GRDC basin. Broad residuals and isolated islands remain independent.
"""
import json
import pathlib
from collections import defaultdict, Counter
from shapely import make_valid, set_precision, unary_union
from shapely.geometry import shape, mapping, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import transform
from shapely.strtree import STRtree
from pyproj import Geod, Transformer

GRID = .0001
GEOD = Geod(ellps="WGS84")
PROJECT = Transformer.from_crs(4326, 6933, always_xy=True).transform

def parts(g):
    if g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    if hasattr(g, "geoms"):
        return [p for child in g.geoms for p in parts(child)]
    return []

def clean(g):
    return unary_union([set_precision(p, GRID) for p in parts(make_valid(g))], grid_size=GRID)

def metrics(p):
    area, perimeter = GEOD.geometry_area_perimeter(orient(p, sign=1))
    return abs(area)/1e6, perimeter/1000

def repair(features, regression=False):
    majors = [f for f in features if not str(f["properties"]["id"]).startswith("hb-")]
    residuals = [f for f in features if str(f["properties"]["id"]).startswith("hb-")]
    assert len(majors) == 520
    major_geoms = [clean(shape(f["geometry"])) for f in majors]
    projected = [transform(PROJECT, g) for g in major_geoms]
    tree = STRtree(projected)
    buffers = {}
    transferred = defaultdict(list)
    counts = Counter()
    retained = []
    removed = []
    audit = {}
    area_transferred = 0.
    for f in residuals:
        fid = str(f["properties"]["id"])
        g = clean(shape(f["geometry"]))
        pp = parts(g)
        keep = []
        moved = Counter()
        for p in pp:
            a, perimeter = metrics(p)
            width = 2*a/max(perimeter, 1e-12)
            compactness = 4*3.141592653589793*a/max(perimeter**2, 1e-12)
            # Fragment groups may include short seam pieces. Standalone
            # polygons need stricter shape and contact evidence.
            fragmented = len(pp) >= 5 and "coastal" not in f["properties"]["name"].lower() and "inland" not in f["properties"]["name"].lower()
            if a > 100 or width > 2 or (not fragmented and compactness > .15):
                keep.append(p)
                continue
            q = transform(PROJECT, p)
            if q.is_empty or q.area <= 0:
                keep.append(p)
                continue
            candidates = []
            for n in tree.query(q, predicate="dwithin", distance=1500 if fragmented else 100):
                n = int(n)
                target = projected[n]
                if n not in buffers:
                    buffers[n] = target.buffer(3500)
                near = q.intersection(buffers[n]).area/q.area
                if near < .95:
                    continue
                contact = q.boundary.intersection(target.buffer(150)).length/max(q.length, 1e-12)
                if not fragmented and contact < .30:
                    continue
                candidates.append((contact, near, -q.distance(target), n))
            if not candidates:
                keep.append(p)
                continue
            n = max(candidates)[-1]
            transferred[n].append(p)
            mid = str(majors[n]["properties"]["id"])
            moved[mid] += 1
            counts[mid] += 1
            area_transferred += a
        if moved:
            audit[fid] = {"parts": len(pp), "transferred": dict(moved), "retained": len(keep)}
        if not keep:
            removed.append(fid)
        elif moved:
            remaining = clean(unary_union(keep, grid_size=GRID))
            props = dict(f["properties"], area=round(sum(metrics(p)[0] for p in parts(remaining)),2))
            retained.append(dict(f, properties=props, geometry=mapping(remaining)))
        else:
            retained.append(f)
    if regression:
        print("1721 audit:", json.dumps(audit.get("hb-1040034260")), flush=True)
        assert "hb-1040034260" in removed, "1721 must no longer be a standalone feature"
        assert set(audit["hb-1040034260"]["transferred"]) == {"1229"}, "1721 must transfer to the Nile"
    repaired = []
    for i, f in enumerate(majors):
        if i not in transferred:
            repaired.append(f)
            continue
        merged = clean(unary_union([major_geoms[i], *transferred[i]], grid_size=GRID))
        assert not merged.is_empty and merged.is_valid
        # GRDC area, names and identifiers are source metadata; do not overwrite.
        repaired.append(dict(f, geometry=mapping(merged)))
    out = retained + repaired
    assert 1000 <= len(out) <= 2000, len(out)
    assert len({str(f["properties"]["id"]) for f in out}) == len(out)
    assert {str(f["properties"]["id"]) for f in majors} == {str(f["properties"]["id"]) for f in repaired}
    print(f"Audited {len(residuals)} supplemental regions; transferred {sum(counts.values())} components ({area_transferred:.1f} km2); removed {len(removed)} empty regions; {len(out)} output features.", flush=True)
    return out, {"regions":len(residuals),"components":sum(counts.values()),"area_km2":round(area_transferred,2),"removed":removed,"audit":audit}

def verify(before, after):
    a = [clean(shape(f["geometry"])) for f in before]
    b = [clean(shape(f["geometry"])) for f in after]
    assert all(not g.is_empty and g.is_valid for g in b)
    u = unary_union(a, grid_size=GRID)
    v = unary_union(b, grid_size=GRID)
    delta = transform(PROJECT, u.symmetric_difference(v, grid_size=GRID)).area
    total = transform(PROJECT, u).area
    print(f"Footprint change: {delta/1e6:.3f} km2 ({delta/total:.8%})", flush=True)
    assert delta/total < .000001, "Mapped land footprint changed"
    old_overlap = sum(transform(PROJECT,g).area for g in a) - total
    new_overlap = sum(transform(PROJECT,g).area for g in b) - transform(PROJECT,v).area
    assert new_overlap-old_overlap < max(1e6,total*.000001), "New overlaps"

def main():
    path = pathlib.Path("data/river-basins-level4.geojson")
    data = json.loads(path.read_text())
    out, report = repair(data["features"], regression=True)
    verify(data["features"], out)
    path.write_text(json.dumps(dict(data,features=out),ensure_ascii=False,separators=(",",":"))+"\n", encoding="utf-8")
    pathlib.Path("/tmp/river-basins-repair-report.json").write_text(json.dumps(report,indent=2))
if __name__ == "__main__":
    main()
