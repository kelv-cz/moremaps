#!/usr/bin/env python3
"""Build a local atlas-scale copy of GRDC Major River Basins (2020)."""
import argparse, json, math, pathlib, tempfile, urllib.request, zipfile
from shapely import make_valid, set_precision
from shapely.geometry import shape, mapping, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree

URL = "https://grdc.bafg.de/downloads/GRDC_Major_River_Basins_json.zip"
PALETTE = ["#9dbb8f","#c7b37a","#c98f7a","#88a9b8","#b39ac9","#d8c27a","#8fb7a2","#caa6b8"]

def polygonal(g):
    if g.geom_type in ("Polygon","MultiPolygon"):
        return g
    if hasattr(g,"geoms"):
        parts = [polygonal(x) for x in g.geoms]
        return unary_union([x for x in parts if not x.is_empty])
    return Polygon()

def build(source):
    rows = []
    for f in source["features"]:
        p = {str(k).upper():v for k,v in f["properties"].items()}
        def get(*keys):
            return next((p[k] for k in keys if k in p and p[k] is not None and str(p[k]).strip()), None)
        fid = get("MRBID","MRB_ID","BASIN_ID","BASINID")
        name = get("RIVERBASIN","RIVERBAS","RIVERBA","RIVER_BASIN","BASIN_NAME","BASINNAME","BASIN","NAME")
        area = get("SUM_SUB_AREA","AREA_KM2","SUM_SUB_A","SUM_SUB","DRAINAGE_AREA")
        if fid is None or name is None or area is None:
            raise ValueError(f"Unknown GRDC schema: {sorted(p)}")
        area = float(area)
        if not math.isfinite(area) or area <= 0:
            raise ValueError(f"Invalid basin area {fid}: {area}")
        g = polygonal(make_valid(shape(f["geometry"])))
        g = polygonal(set_precision(g.simplify(0.025,preserve_topology=True),0.0001))
        if g.is_empty or not g.is_valid: raise ValueError(f"Invalid geometry {fid}")
        if not (-180.001 <= g.bounds[0] <= g.bounds[2] <= 180.001 and -90.001 <= g.bounds[1] <= g.bounds[3] <= 90.001):
            raise ValueError(f"Out-of-range geometry {fid}")
        sea, ocean = get("SEA"), get("OCEAN")
        desc = get("DESCRIPT","DESCRIPTION","BASIN_DESC","DESC")
        props = {"id":str(fid),"name":str(name).strip(),"area":round(area,2),
                 "sea":str(sea or ""),"ocean":str(ocean or ""),
                 "desc":str(desc or ""),"urlwiki":""}
        rows.append((props,g))
    if len(rows) != 520 or len({p["id"] for p,g in rows}) != 520:
        raise ValueError(f"Expected 520 uniquely identified GRDC basins, got {len(rows)}")
    rows.sort(key=lambda r:r[0]["id"])
    shapes = [g for p,g in rows]
    tree = STRtree(shapes)
    neighbors = [set(int(j) for j in tree.query(g.buffer(0.06),predicate="intersects"))-{i} for i,g in enumerate(shapes)]
    colors = {}
    for i in sorted(range(len(rows)),key=lambda i:(-len(neighbors[i]),-rows[i][0]["area"],rows[i][0]["id"])):
        used = [colors[j] for j in neighbors[i] if j in colors]
        colors[i] = min(range(len(PALETTE)),key=lambda c:(used.count(c),list(colors.values()).count(c),c))
    return {"type":"FeatureCollection","features":[
        {"type":"Feature","properties":dict(p,color=PALETTE[colors[i]]),"geometry":mapping(g)}
        for i,(p,g) in enumerate(rows)]}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive",type=pathlib.Path)
    parser.add_argument("--output",type=pathlib.Path,default=pathlib.Path("data/river-basins.geojson"))
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        archive=args.archive or pathlib.Path(tmp)/"source.zip"
        if not args.archive: urllib.request.urlretrieve(URL,archive)
        with zipfile.ZipFile(archive) as z:
            names=[n for n in z.namelist() if pathlib.PurePosixPath(n).name.lower() in ("mrb_basins.json","mrb_basins.geojson","mrb_basin.json","mrb_basin.geojson")]
            if len(names)!=1: raise ValueError(f"Expected one basin dataset, got {names}")
            with z.open(names[0]) as f: result=build(json.load(f))
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(result,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
        print(f"Validated {len(result['features'])} polygons; {args.output.stat().st_size} bytes")
if __name__=="__main__": main()
