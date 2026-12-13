#!/usr/bin/env python3
"""Verify simplified atlas geometry against the exact original GeoJSON."""
import json, sys, pathlib
from shapely import make_valid, set_precision, unary_union
from shapely.geometry import shape, mapping, Polygon
from shapely.ops import transform
from pyproj import Transformer

before, after, dest = map(pathlib.Path,sys.argv[1:4])
a=json.loads(before.read_text()); b=json.loads(after.read_text())
orig={str(f["properties"]["id"]):f for f in a["features"]}
new={str(f["properties"]["id"]):f for f in b["features"]}
assert len(orig)==len(new)==len(a["features"])==len(b["features"]) and 1000 <= len(orig) <= 2000 and orig.keys()==new.keys(), "Feature loss or ID change"
def polygonal(g):
    if g.geom_type in ("Polygon","MultiPolygon"): return g
    if hasattr(g,"geoms"): return unary_union([polygonal(x) for x in g.geoms])
    return Polygon()
def valid(g):
    return polygonal(make_valid(g)) if not g.is_valid else g
def vertices(g):
    polys=[g["coordinates"]] if g["type"]=="Polygon" else g["coordinates"]
    return sum(len(ring) for p in polys for ring in p)
project=Transformer.from_crs(4326,6933,always_xy=True).transform
old_shapes=[]; new_shapes=[]; features=[]; fallback=0; repaired=0
for k,f in orig.items():
    p=valid(shape(f["geometry"])); g=shape(new[k]["geometry"])
    if not g.is_valid:
        g=valid(g); repaired+=1
    pp=transform(project,p); gg=transform(project,g)
    if g.is_empty or not g.is_valid or g.geom_type not in ("Polygon","MultiPolygon") or abs(gg.area-pp.area)>max(pp.area*.04,2e6):
        g=p; gg=pp; fallback+=1
    old_shapes.append(p); new_shapes.append(g)
    # Copy the original properties exactly; only geometry may change.
    features.append(dict(f,geometry=mapping(g)))
out={"type":"FeatureCollection","features":features}
n0=sum(vertices(f["geometry"]) for f in a["features"])
n1=sum(vertices(f["geometry"]) for f in features)
ratio=n1/n0
print(f"Vertices: {n0} -> {n1} ({ratio:.2%} retained); fallback={fallback}; repaired={repaired}",flush=True)
assert ratio<=.75, f"Insufficient simplification: {ratio}"
# Compare the overall footprint, including any newly exposed holes.
grid=.0001
u=unary_union([set_precision(g,grid) for g in old_shapes],grid_size=grid)
v=unary_union([set_precision(g,grid) for g in new_shapes],grid_size=grid)
missing=transform(project,u.difference(v,grid_size=grid)).area
extra=transform(project,v.difference(u,grid_size=grid)).area
total=transform(project,u).area
print(f"Original land footprint retained: {1-missing/total:.6%}; missing={missing/1e6:.1f} km2, extra={extra/1e6:.1f} km2",flush=True)
assert (missing+extra)/total<.001, "Excessive footprint change"
old_overlap=sum(transform(project,g).area for g in old_shapes)-total
new_overlap=sum(transform(project,g).area for g in new_shapes)-transform(project,v).area
print(f"Change in overlapping area: {(new_overlap-old_overlap)/1e6:.1f} km2",flush=True)
assert new_overlap-old_overlap<total*.0005, "Excessive new overlap"
dest.write_text(json.dumps(out,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
print(f"Bytes: {before.stat().st_size} -> {dest.stat().st_size} ({dest.stat().st_size/before.stat().st_size:.2%} retained)",flush=True)
