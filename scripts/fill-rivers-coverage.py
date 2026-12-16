import json
from pathlib import Path
from shapely import make_valid, union_all
from shapely.geometry import shape, mapping
from shapely.ops import orient
from pyproj import Geod
p=Path("data/rivers-basins.geojson")
d=json.loads(p.read_text())
r=json.loads(Path("data/drainage-regions.geojson").read_text())
land=json.loads(Path("data/river-basins-land.geojson").read_text())
def polys(g):
    if g.geom_type=="Polygon":
        yield g
    elif hasattr(g,"geoms"):
        for x in g.geoms: yield from polys(x)
def clean(g): return union_all(list(polys(make_valid(g))))
used=clean(union_all([clean(shape(f["geometry"])) for f in d["features"]]))
mask=clean(shape(land["geometry"])) if land["type"]=="Feature" else clean(union_all([shape(f["geometry"]) for f in land["features"]])) if land["type"]=="FeatureCollection" else clean(shape(land))
geod=Geod(ellps="WGS84")
def add(g, id, name, drainage, color):
    parts=list(polys(clean(g)))
    if not parts: return
    from shapely.geometry import MultiPolygon
    a=sum(abs(geod.geometry_area_perimeter(orient(x,1))[0]) for x in parts)/1e6
    d["features"].append({"type":"Feature","properties":{"id":id,"name":name,"sourceName":name,"area":round(a,3),"drainage":drainage,"color":color},"geometry":mapping(MultiPolygon(parts))})
    print(id,len(parts),a)
for f in r["features"]:
    props=f["properties"]; k=props["id"]
    g=clean(shape(f["geometry"])).intersection(mask).difference(used)
    inland=k in {"other","caspian","aral","chad"}
    add(g,"gap-"+k,"Land without drainage data" if inland else "Coastal drainage — "+props["name"],"Endorheic" if inland else "Exorheic","#e8e0bd" if inland else "#d2e5ec")
    used=union_all([used,clean(g)])
add(mask.difference(used),"gap-unclassified","Land without drainage data","Unknown","#d8d8d8")
p.write_text(json.dumps(d,ensure_ascii=False,separators=(",",":"))+"\n")
