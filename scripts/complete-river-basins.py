#!/usr/bin/env python3
"""Complete GRDC named basins with HydroBASINS level-3 drainage regions.
Preserve existing named basin IDs. Unnamed residual regions are not assigned
invented river names; Antarctica is a neutral, explicitly unmapped landmass.
"""
import json, pathlib, tempfile, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
import shapefile
from shapely import make_valid, set_precision
from shapely.geometry import shape, mapping, Polygon, MultiPolygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.strtree import STRtree
from pyproj import Geod

ROOT = pathlib.Path("data")
REGIONS = {"af":("Africa","Afrika"),"eu":("Europe","Evropa"),"si":("Siberia","Sibiř"),"as":("Asia","Asie"),"au":("Australia and Oceania","Austrálie a Oceánie"),"sa":("South America","Jižní Amerika"),"na":("North America","Severní Amerika"),"ar":("Arctic","Arktida"),"gr":("Greenland","Grónsko")}
URL = "https://data.hydrosheds.org/file/HydroBASINS/standard/hybas_{}_lev03_v1c.zip"
PALETTE = ["#9dbb8f","#c7b37a","#c98f7a","#88a9b8","#b39ac9","#d8c27a","#8fb7a2","#caa6b8"]
GEOD = Geod(ellps="WGS84")
GRID = 0.0001

def polygonal(g):
    if g.geom_type in ("Polygon","MultiPolygon"): return g
    if hasattr(g,"geoms"): return unary_union([polygonal(x) for x in g.geoms])
    return Polygon()

def clean(g):
    return polygonal(set_precision(polygonal(make_valid(g)),GRID))

def area(g):
    parts = [g] if g.geom_type == "Polygon" else list(g.geoms)
    return sum(abs(GEOD.geometry_area_perimeter(orient(p,sign=1))[0])/1e6 for p in parts)

def fetch_region(code,tmp):
    path = tmp / f"{code}.zip"
    with urllib.request.urlopen(URL.format(code),timeout=120) as r:
        path.write_bytes(r.read())
    with zipfile.ZipFile(path) as z:
        shp = next(n for n in z.namelist() if n.lower().endswith(".shp"))
        prefix = shp[:-4]
        with z.open(shp) as sh, z.open(prefix+".shx") as sx, z.open(prefix+".dbf") as db:
            reader = shapefile.Reader(shp=sh,shx=sx,dbf=db)
            out = []
            for row in reader.iterShapeRecords():
                p = row.record.as_dict()
                g = clean(shape(row.shape.__geo_interface__).simplify(.025,preserve_topology=True))
                if not g.is_empty:
                    out.append((code,p,g))
            print(f"{code}: {len(out)} level-3 regions",flush=True)
            return out

def main():
    source=json.loads((ROOT/"river-basins.geojson").read_text())
    majors=source["features"]
    assert len(majors)==520
    original=[clean(shape(f["geometry"])) for f in majors]
    occupied=unary_union(original,grid_size=GRID)
    with tempfile.TemporaryDirectory() as t:
        with ThreadPoolExecutor(max_workers=5) as pool:
            groups=list(pool.map(lambda code:fetch_region(code,pathlib.Path(t)),REGIONS))
    base=[row for group in groups for row in group]
    assert len(base)>200
    residual=[]
    for code,p,g in base:
        rest=clean(g.difference(occupied,grid_size=GRID))
        if rest.is_empty: continue
        parts=[rest] if rest.geom_type=="Polygon" else list(rest.geoms)
        # Discard only tiny rounding slivers (<1 km²); quantify their total area below.
        parts=[part for part in parts if area(part)>=1]
        if not parts: continue
        rest=clean(unary_union(parts,grid_size=GRID))
        if rest.is_empty: continue
        size=area(rest)
        en,cs=REGIONS[code]; pf=str(p["PFAF_ID"]); fid="hb-"+str(p["HYBAS_ID"])
        name=f"{en} – other drainage {pf}"
        name_cs=f"{cs} – ostatní povodí {pf}"
        props={"id":fid,"name":name,"nameCs":name_cs,"area":round(size,2),"desc":"Remaining drainage areas within HydroBASINS level-3 region "+pf+", excluding the separately mapped major river basins. Not a single named river basin.","descCs":"Zbývající odtokové oblasti regionu HydroBASINS úrovně 3 mimo samostatně mapovaná hlavní povodí.","source":"HydroBASINS v1c, level 3","urlwiki":""}
        residual.append((props,rest))
    assert len(residual)>100
    # Keep existing named-basin colors and select a contrasting color for each
    # adjacent residual region; the 520 original IDs and geometries are stable.
    shapes=original+[g for p,g in residual]
    tree=STRtree(shapes)
    color={i:f["properties"]["color"] for i,f in enumerate(majors)}
    additions=[]
    for i,(p,g) in enumerate(residual,start=len(original)):
        adjacent=[color[int(j)] for j in tree.query(g.buffer(.035),predicate="intersects") if int(j) in color]
        chosen=min(PALETTE,key=lambda c:(adjacent.count(c),list(color.values()).count(c),PALETTE.index(c)))
        color[i]=chosen
        additions.append({"type":"Feature","properties":dict(p,color=chosen),"geometry":mapping(g)})
    # Compare area against the independent full HydroBASINS coverage, not just
    # number of features. No large missing region is accepted.
    reference=unary_union([g for _,_,g in base],grid_size=GRID)
    combined=unary_union(shapes,grid_size=GRID)
    missing=clean(reference.difference(combined,grid_size=GRID))
    missing_area=0 if missing.is_empty else area(missing)
    reference_area=area(reference)
    coverage=1-missing_area/reference_area
    print(f"Coverage of HydroBASINS land: {coverage:.6%}; missing {missing_area:.1f} km²; added {len(additions)} regions",flush=True)
    assert coverage>.999, f"Insufficient coverage: {coverage}"
    # Antarctica is not provided by HydroBASINS. Use real Natural Earth land
    # geometry, clearly marked as not covered; never call it a river basin.
    url="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson"
    with urllib.request.urlopen(url,timeout=60) as r: countries=json.load(r)
    antarctica=next(f for f in countries["features"] if f["properties"].get("ADM0_A3")=="ATA")
    additions.append({"type":"Feature","properties":{"id":"unmapped-antarctica","name":"Antarctica (no basin data)","nameCs":"Antarktida (bez dat povodí)","desc":"Antarctica is outside HydroBASINS coverage. The neutral polygon shows only the continental landmass.","descCs":"Antarktida není pokryta daty HydroBASINS. Šedá plocha znázorňuje pouze pevninu.","color":"#e7e5df","source":"Natural Earth"},"geometry":antarctica["geometry"]})
    features=additions+majors
    assert len({f["properties"]["id"] for f in features})==len(features)
    out={"type":"FeatureCollection","features":features}
    dest=ROOT/"river-basins-complete.geojson"
    dest.write_text(json.dumps(out,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    print(f"{len(features)} features, {dest.stat().st_size} bytes",flush=True)
    assert dest.stat().st_size<15_000_000

if __name__=="__main__":main()
