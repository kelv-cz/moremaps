#!/usr/bin/env python3
"""Build a world map grouped by final outlet, with HydroBASINS for missing coverage."""
import argparse
import json
import re
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

from pyproj import Geod
from shapely import STRtree, coverage_is_valid, coverage_simplify, make_valid, set_precision, union_all
from shapely.geometry import MultiPolygon, box, shape
from shapely.geometry.polygon import orient

DATA = Path("data")
GRID = 0.001
SIMPLIFY = 0.025
HYDRO_URL = "https://services1.arcgis.com/RTK5Unh1Z71JKIiR/arcgis/rest/services/WeighedCSIs_HydroBasinL4_112024/FeatureServer/0/query"
GEOD = Geod(ellps="WGS84")
REGIONS = {
    "caspian": ("Caspian Sea", "Kaspické moře", "Q5484"),
    "aral": ("Aral Sea", "Aralské jezero", "Q35883"),
    "chad": ("Lake Chad", "Čadské jezero", "Q208396"),
    "other": ("Other endorheic basins", "Ostatní bezodtoké oblasti", ""),
    "atlantic": ("Atlantic Ocean", "Atlantský oceán", "Q97"),
    "indian": ("Indian Ocean", "Indický oceán", "Q1239"),
    "pacific": ("Pacific Ocean", "Tichý oceán", "Q98"),
    "arctic": ("Arctic Ocean", "Severní ledový oceán", "Q788"),
    "southern": ("Southern Ocean", "Jižní oceán", "Q7354"),
}
INLAND = {"caspian", "aral", "chad", "other"}


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def polygons(geometry):
    if geometry.is_empty:
        return
    if geometry.geom_type == "Polygon":
        yield geometry
    else:
        for component in getattr(geometry, "geoms", ()):
            yield from polygons(component)


def merge(geometries):
    return union_all(list(geometries), grid_size=GRID)


def clean(geometry):
    return set_precision(merge(polygons(make_valid(geometry))), GRID)


def clip(geometry, mask):
    return merge(polygons(geometry.intersection(mask, grid_size=GRID)))


def features(name):
    return load(name)["features"]


def ocean_group(value):
    match = re.fullmatch(r"(?:(?:north|south) )?(atlantic|pacific|indian|arctic|southern)(?: ocean)?", str(value).strip().lower())
    return match[1] if match else None


def atlas_group(p):
    destination = " ".join(str(p.get(key) or "").lower() for key in ("sea", "secondarySea"))
    for name, category in (("caspian sea", "caspian"), ("aral sea", "aral"), ("lake chad", "chad")):
        if name in destination:
            return category
    name = str(p.get("name", "")).strip().lower()
    if name in {"chad", "tchad", "lake chad"}:
        return "chad"
    if p.get("ocean") == "---" or "endorheic" in str(p.get("ocean", "")).lower() or p.get("drainage") == "Endorheic":
        return "other"
    return ocean_group(p.get("ocean"))


def atlas():
    config = Path("earth-globe-options.js").read_text(encoding="utf-8")
    supplement = set(json.loads(re.search(r"grdcSupplement:(\[[^\n]*?\])", config)[1]))
    metadata = load("river-basins-drainage.json")["features"]
    primary = features("river-basins-more.geojson")
    groups = {}
    seeds = defaultdict(list)
    for f in primary:
        p = f["properties"]
        kind = atlas_group({**p, **metadata[p["id"]]})
        groups[p["id"]] = kind
        if kind:
            seeds[kind].append(clean(shape(f["geometry"])))
    for f in features("river-basins.geojson") + features("river-basins-grdc-gaps.geojson"):
        p = f["properties"]
        if not str(p["id"]).startswith("grdc-") and str(p["id"]) not in supplement:
            continue
        kind = groups.get(p.get("drainageFrom")) or atlas_group(p)
        if kind:
            seeds[kind].append(clean(shape(f["geometry"])))
    return {kind: clean(merge(parts).simplify(SIMPLIFY, preserve_topology=True)) for kind, parts in seeds.items()}


def hydro_attributes(path):
    if path:
        records = json.loads(path.read_text(encoding="utf-8"))["features"]
    else:
        query = urlencode({
            "where": "1=1", "outFields": "HYBAS_ID,NEXT_SINK,ENDO",
            "returnGeometry": "false", "f": "json", "resultRecordCount": 2000,
        })
        with urlopen(f"{HYDRO_URL}?{query}", timeout=45) as response:
            records = json.load(response)["features"]
    return {int(f["attributes"]["HYBAS_ID"]): f["attributes"] for f in records}


def supplemental(seeds, attributes):
    basin_shapes = {
        int(f["properties"]["id"][3:]): clean(shape(f["geometry"]))
        for f in features("river-basins-level4.geojson")
    }
    if basin_shapes.keys() != attributes.keys():
        raise ValueError("HydroBASINS geometry and topology differ")
    marine = defaultdict(list)
    for f in features("oceans-seas.geojson"):
        p = f["properties"]
        kind = ocean_group(p["name"])
        if p["rank"] == 0 and kind:
            marine[kind].append(clean(shape(f["geometry"])))
    marine = {kind: merge(parts).buffer(0.35) for kind, parts in marine.items()}
    indices = {
        kind: STRtree(list(polygons(geometry)))
        for kind, geometry in seeds.items()
    }
    roots = {}
    for sink_id in sorted({int(p["NEXT_SINK"]) for p in attributes.values()}):
        sink = basin_shapes[sink_id]
        terminal = attributes[sink_id]
        candidates = INLAND - {"other"} if terminal["ENDO"] else set(seeds) - INLAND
        hectares = {
            kind: sum(
                sink.intersection(indices[kind].geometries[i], grid_size=GRID).area
                for i in indices[kind].query(sink, predicate="intersects")
            )
            for kind in sorted(candidates & seeds.keys())
        }
        winner = max(hectares, key=hectares.get) if hectares else None
        best = hectares.get(winner, 0)
        if terminal["ENDO"]:
            roots[sink_id] = winner if best >= sink.area * 0.15 else "other"
        elif best >= sink.area * 0.08 and best >= 0.72 * sum(hectares.values()):
            roots[sink_id] = winner
        else:
            # Only use ocean proximity for a terminal polygon with coastal contact.
            touches = {
                kind: sink.intersection(ocean, grid_size=GRID).area
                for kind, ocean in marine.items() if sink.intersects(ocean)
            }
            winner = max(touches, key=touches.get) if touches else None
            best = touches.get(winner, 0)
            roots[sink_id] = winner if best > 0 and best >= 0.8 * sum(touches.values()) else None
    grouped = defaultdict(list)
    for basin_id, geometry in basin_shapes.items():
        kind = roots[int(attributes[basin_id]["NEXT_SINK"])]
        if kind:
            grouped[kind].append(geometry)
    return {kind: clean(merge(parts).simplify(SIMPLIFY, preserve_topology=True)) for kind, parts in grouped.items()}


def finished_regions(primary, extra, land):
    used = MultiPolygon()
    regions = {}
    for kind in REGIONS:
        base = clip(primary.get(kind, MultiPolygon()), land)
        regions[kind] = base.difference(used, grid_size=GRID)
        used = merge((used, base))
    for kind in REGIONS:
        more = clip(extra.get(kind, MultiPolygon()), land)
        regions[kind] = merge((regions[kind], more.difference(used, grid_size=GRID)))
        used = merge((used, more))
    ordered = [MultiPolygon(list(polygons(regions[kind]))) for kind in REGIONS]
    if coverage_is_valid(ordered):
        simplified = coverage_simplify(ordered, SIMPLIFY)
        if coverage_is_valid(simplified):
            return dict(zip(REGIONS, simplified))
    # Align category borders if a snapped input has unmatched vertices.
    used = MultiPolygon()
    for kind, geometry in zip(REGIONS, ordered):
        geometry = clip(clean(geometry.simplify(SIMPLIFY, preserve_topology=True)), land)
        regions[kind] = geometry.difference(used, grid_size=GRID)
        used = merge((used, geometry))
    return regions


def area_km2(geometry):
    # Split world-spanning polygons before computing signed geodesic areas.
    return round(sum(
        abs(GEOD.geometry_area_perimeter(orient(p))[0])
        for lon in range(-180, 180, 90)
        for p in polygons(geometry.intersection(box(lon, -90, lon + 90, 90)))
    ) / 1e6)


def build(attributes):
    land = clean(shape(load("river-basins-land.geojson")))
    primary = atlas()
    print("Registered atlas drainage groups", flush=True)
    extra = supplemental(primary, attributes)
    print("Classified HydroBASINS terminal drainage", flush=True)
    # Country coastline south of 60°S gives the continent-scale outlet of Antarctic ice drainage.
    extra["southern"] = merge((extra.get("southern", MultiPolygon()), clip(land, box(-180, -90, 180, -60))))
    regions = finished_regions(primary, extra, land)
    output = []
    for kind, (name, name_cs, wiki) in REGIONS.items():
        geo = clean(regions[kind])
        if geo.is_empty or not geo.is_valid:
            raise ValueError(f"Invalid region: {kind}")
        props = {"id": kind, "name": name, "nameCs": name_cs, "area": area_km2(geo)}
        if wiki:
            props["urlwiki"] = f"https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/{wiki}"
        coordinates = [
            [[[round(x, 3), round(y, 3)] for x, y in ring.coords] for ring in [p.exterior, *p.interiors]]
            for p in polygons(geo)
        ]
        output.append({"type": "Feature", "properties": props, "geometry": {"type": "MultiPolygon", "coordinates": coordinates}})
        print(kind, props["area"], "km²", len(coordinates), "polygons", flush=True)
    return {"type": "FeatureCollection", "features": output}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hydro-attributes", type=Path, help="Local copy of the ArcGIS topology query")
    args = parser.parse_args()
    dataset = build(hydro_attributes(args.hydro_attributes))
    (DATA / "drainage-regions.geojson").write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
