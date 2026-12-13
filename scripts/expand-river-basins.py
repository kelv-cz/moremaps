#!/usr/bin/env python3
"""Complete GRDC named basins with HydroBASINS level-4 drainage regions.
Preserve existing named basin IDs. Unnamed residual regions are not assigned
invented river names; Antarctica is a neutral, explicitly unmapped landmass.
"""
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
        data=query({"objectIds":",".join(map(str,ids[i:i+80])),"outFields":"HYBAS_ID,PFAF_ID,ENDO,COAST","outSR":"4326","returnGeometry":"true","maxAllowableOffset":"0.015","geometryPrecision":"5","f":"geojson"})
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
    source=json.loads((ROOT/"river-basins.geojson").read_text())
    majors=source["features"]
    assert len(majors)==520
    original=[clean(shape(f["geometry"])) for f in majors]
    occupied=unary_union(original,grid_size=GRID)
    base=fetch_global()
    assert len(base)==1342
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
        name=f"{en} – {'inland drainage' if p['ENDO'] else 'coastal drainage' if p['COAST'] else 'drainage region'} {pf}"
        name_cs=f"{cs} – {'bezodtoká oblast' if p['ENDO'] else 'pobřežní povodí' if p['COAST'] else 'odtoková oblast'} {pf}"
        props={"id":fid,"name":name,"nameCs":name_cs,"area":round(size,2),"desc":"Remaining drainage areas within HydroBASINS level-4 region "+pf+", excluding the separately mapped major river basins. Not a single named river basin.","descCs":"Zbývající odtokové oblasti regionu HydroBASINS úrovně 4 mimo samostatně mapovaná hlavní povodí.","source":"HydroBASINS v1c, level 4","urlwiki":""}
        residual.append((props,rest))
    assert 1000 <= len(residual)+len(majors) <= 2000, f"Unexpected output count {len(residual)+len(majors)}"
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
    assert 125_000_000 < reference_area < 145_000_000, f'Unexpected total land area {reference_area}'
    coverage=1-missing_area/reference_area
    print(f"Coverage of HydroBASINS land: {coverage:.6%}; missing {missing_area:.1f} km²; added {len(additions)} regions",flush=True)
    assert coverage>.999, f"Insufficient coverage: {coverage}"
    # Antarctica has no hydrological coverage; leave the basemap visible.
    from repair_river_basin_slivers import repair, verify
    features, _ = repair(additions+majors)
    verify(additions+majors, features)
    assert len({f["properties"]["id"] for f in features})==len(features)
    out={"type":"FeatureCollection","features":features}
    dest=ROOT/"river-basins-level4.geojson"
    dest.write_text(json.dumps(out,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    print(f"{len(features)} features, {dest.stat().st_size} bytes",flush=True)
    assert dest.stat().st_size<15_000_000

if __name__=="__main__":main()
