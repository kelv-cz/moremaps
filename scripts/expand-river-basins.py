#!/usr/bin/env python3
"""Build the atlas from HydroBASINS level 4 alone; Antarctica is excluded."""
import json, pathlib, urllib.request, urllib.parse, time
from shapely import make_valid, set_precision, unary_union
from shapely.geometry import shape, mapping, Polygon, MultiPolygon
from shapely.geometry.polygon import orient
from shapely.strtree import STRtree
from pyproj import Geod

ROOT = pathlib.Path("data")
REGIONS = {"af":("Africa","Afrika"),"eu":("Europe","Evropa"),"si":("Siberia","Sibiř"),"as":("Asia","Asie"),"au":("Australia and Oceania","Austrálie a Oceánie"),"sa":("South America","Jižní Amerika"),"na":("North America","Severní Amerika"),"ar":("Arctic","Arktida"),"gr":("Greenland","Grónsko")}
URL = "https://services1.arcgis.com/RTK5Unh1Z71JKIiR/arcgis/rest/services/WeighedCSIs_HydroBasinL4_112024/FeatureServer/0/query"
REGION_IDS = dict(zip('123456789', ['af','eu','si','as','au','sa','na','ar','gr']))
PALETTE = ["#a9d77c","#f6c66b","#f3a18a","#d6a5e8","#f4e18a","#86cba0","#ef9bc0","#e7ad77"]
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

def query(params):
    url=URL+"?"+urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Moremaps atlas data import"}),timeout=120) as r:
                response=json.load(r)
            if "error" in response: raise ValueError(response["error"])
            return response
        except Exception:
            if attempt==2: raise
            time.sleep(2**attempt)

def fetch_global():
    ids=query({"where":"1=1","returnIdsOnly":"true","f":"json"})["objectIds"]
    assert len(ids)==1342, f"Unexpected HydroBASINS L4 count: {len(ids)}"
    rows=[]
    for i in range(0,len(ids),80):
        data=query({"objectIds":",".join(map(str,ids[i:i+80])),"outFields":"HYBAS_ID,PFAF_ID,ENDO,COAST","outSR":"4326","returnGeometry":"true","geometryPrecision":"5","f":"geojson"})
        assert len(data["features"])==len(ids[i:i+80]), "Truncated source page"
        for f in data["features"]:
            props=f["properties"]
            fid=str(int(props["HYBAS_ID"]))
            code=REGION_IDS[fid[0]]
            p={"HYBAS_ID":fid,"PFAF_ID":str(int(props["PFAF_ID"])),"ENDO":int(props.get("ENDO") or 0),"COAST":int(props.get("COAST") or 0)}
            g=clean(shape(f["geometry"]))
            if g.is_empty: raise ValueError(f"Empty source basin {fid}")
            rows.append((code,p,g))
        print(f"Fetched {len(rows)}/1342",flush=True)
    assert len(set(code for code,p,g in rows))==9
    return rows

def main():
    base=sorted(fetch_global(),key=lambda row:row[1]["HYBAS_ID"])
    assert len(base)==1342
    shapes=[g for _,_,g in base]
    tree=STRtree(shapes)
    colors={}
    features=[]
    for i,(code,p,g) in enumerate(base):
        en,cs=REGIONS[code]
        pf=p["PFAF_ID"]
        kind="inland drainage" if p["ENDO"] else "coastal drainage" if p["COAST"] else "drainage region"
        kind_cs="bezodtoká oblast" if p["ENDO"] else "pobřežní povodí" if p["COAST"] else "odtoková oblast"
        adjacent=[colors[int(j)] for j in tree.query(g.buffer(.035),predicate="intersects") if int(j) in colors]
        chosen=min(PALETTE,key=lambda c:(adjacent.count(c),list(colors.values()).count(c),PALETTE.index(c)))
        colors[i]=chosen
        props={"id":"hb-"+p["HYBAS_ID"],"name":f"{en} – {kind} {pf}","nameCs":f"{cs} – {kind_cs} {pf}","area":round(area(g),2),"desc":f"HydroBASINS level-4 drainage region {pf}.","descCs":f"Odtoková oblast HydroBASINS úrovně 4, {pf}.","source":"HydroBASINS v1c, level 4","urlwiki":"","color":chosen}
        assert g.is_valid and props["area"]>0
        features.append({"type":"Feature","properties":props,"geometry":mapping(g)})
    assert len({f["properties"]["id"] for f in features})==1342
    reference=unary_union(shapes,grid_size=GRID)
    assert 125_000_000 < area(reference) < 145_000_000
    dest=ROOT/"river-basins-level4.geojson"
    dest.write_text(json.dumps({"type":"FeatureCollection","features":features},ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    print(f"{len(features)} HydroBASINS-only features, {dest.stat().st_size} bytes",flush=True)

if __name__=="__main__":main()
