import json, math
from pathlib import Path
from collections import defaultdict, Counter
from shapely import make_valid
from shapely.geometry import shape, mapping, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely.affinity import scale

path=Path("data/river-basins-level4.geojson")
data=json.loads(path.read_text())
features=data["features"]
def parts(g):
    if g.geom_type=="Polygon": return [g] if not g.is_empty else []
    return [p for q in getattr(g,"geoms",[]) for p in parts(q)]
def clean(g): return unary_union(parts(make_valid(g)))
geoms=[clean(shape(f["geometry"])) for f in features]
major=[i for i,f in enumerate(features) if not f["properties"]["id"].startswith("hb-")]
assert len(major)==520 and len(features)==1748
tree=STRtree([geoms[i] for i in major])
add=defaultdict(list)
remaining={}
audit=[]
target="hb-1040034260"
for i,f in enumerate(features):
    p=f["properties"]
    if i in major: continue
    keep=[]
    for g in parts(geoms[i]):
        # A narrow, predominantly adjacent strip is a display-scale overlay mismatch.
        # Scale longitude locally so width tests are approximately metric.
        c=max(.05,math.cos(math.radians(g.centroid.y)))
        local=scale(g,xfact=c,yfact=1,origin=(0,0))
        narrow=local.buffer(-0.025).is_empty
        if not narrow and p["id"]!=target:
            keep.append(g); continue
        scores=[]
        for k in tree.query(g.buffer(.12)):
            j=major[int(k)]
            other=geoms[j]
            # Require most of the strip to lie within a narrow band of the named basin.
            close=g.intersection(other.buffer(.035)).area/g.area
            edge=g.boundary.intersection(other.boundary.buffer(.015)).length/g.length
            scores.append((close,edge,j))
        scores.sort(reverse=True)
        if not scores:
            keep.append(g);continue
        close,edge,j=scores[0]
        specific=p["id"]==target and features[j]["properties"]["id"]=="1229"
        confident=(close>=.92 and edge>=.45 and (len(scores)==1 or close-scores[1][0]>=.20))
        if not (confident or (specific and close>=.80)):
            keep.append(g);continue
        add[j].append(g)
        audit.append((p["id"],features[j]["properties"]["id"],g.area))
    remaining[i]=keep
assert not remaining[next(i for i,f in enumerate(features) if f["properties"]["id"]==target)], "1721 contains unresolved components; do not publish"
assert audit
out=[]
for i,f in enumerate(features):
    if i in remaining:
        if not remaining[i]:continue
        g=clean(unary_union(remaining[i]))
        if len(remaining[i])!=len(parts(geoms[i])):
            # Keep source estimate proportional to remaining display geometry.
            f["properties"]["area"]=round(f["properties"]["area"]*g.area/geoms[i].area,2)
    elif i in add:
        g=clean(unary_union([geoms[i],*add[i]]))
        # Named basin area remains authoritative GRDC source value.
    else:
        out.append(f);continue
    assert g.is_valid and not g.is_empty
    f["geometry"]=mapping(g)
    out.append(f)
before=unary_union(geoms)
after=unary_union([clean(shape(f["geometry"])) for f in out])
assert before.symmetric_difference(after).area < max(1e-8,before.area*1e-8)
assert len({f["properties"]["id"] for f in out})==len(out)
assert all(f["properties"]["id"]!=target for f in out)
assert sum(not f["properties"]["id"].startswith("hb-") for f in out)==520
data["features"]=out
path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n")
print("Moved components:",len(audit),"affected supplements:",len(set(a[0] for a in audit)),"remaining features:",len(out))
print("1721 destinations:",Counter(b for a,b,_ in audit if a==target))
