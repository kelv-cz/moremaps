#!/usr/bin/env python3
"""Fill substantial holes in the atlas with uncovered GRDC basin geometry."""
import json
import re
import unicodedata
from pathlib import Path

from pyproj import Transformer
from shapely import STRtree, make_valid, transform, union_all
from shapely.geometry import MultiPolygon, mapping, shape

DATA = Path("data")
GRID = 0.00001
EQUAL_AREA = Transformer.from_crs(4326, 6933, always_xy=True)
MIN_AREA = 30_000_000  # 30 km²
MIN_CORE_AREA = 5_000_000  # 5 km² after a 2.5 km inward buffer
ALIASES = {"lake eyre": "lake eyre basin", "murray": "murray darling", "tarim he": "tarim"}


def parts(geometry):
    if geometry.is_empty:
        return
    if geometry.geom_type == "Polygon":
        yield geometry
    else:
        for component in getattr(geometry, "geoms", ()):
            yield from parts(component)


def basin_name(value):
    name = unicodedata.normalize("NFKD", value.split("(")[0].casefold())
    return "".join(char for char in name if char.isascii()).strip()


def features(filename):
    return json.loads((DATA / filename).read_text(encoding="utf-8"))["features"]


def clean(feature):
    return union_all(list(parts(make_valid(shape(feature["geometry"])))), grid_size=GRID)


def build():
    grdc = features("river-basins.geojson")
    primary = features("river-basins-more.geojson")
    config = Path("earth-globe-options.js").read_text(encoding="utf-8")
    existing = set(json.loads(re.search(r"grdcSupplement:(\[[^\n]*?\])", config)[1]))
    assert len(grdc) == len({feature["properties"]["id"] for feature in grdc}) == 520
    assert existing <= {feature["properties"]["id"] for feature in grdc}

    coverage = primary + [feature for feature in grdc if feature["properties"]["id"] in existing]
    shapes = [clean(feature) for feature in coverage]
    tree = STRtree(shapes)
    additions = []
    added_shapes = []
    for feature in grdc:
        source = feature["properties"]
        if source["id"] in existing:
            continue
        basin = clean(feature)
        neighbors = tree.query(basin, predicate="intersects")
        overlaps = {
            int(i): list(parts(basin.intersection(shapes[i], grid_size=GRID)))
            for i in neighbors
        }
        covered = [polygon for group in overlaps.values() for polygon in group]
        for previous in added_shapes:
            if basin.intersects(previous):
                covered.extend(parts(basin.intersection(previous, grid_size=GRID)))
        mask = union_all(covered, grid_size=GRID)
        remainder = basin.difference(mask, grid_size=GRID)
        geometry = []
        area = 0
        for polygon in parts(remainder):
            projected = transform(polygon, EQUAL_AREA.transform, interleaved=False)
            if projected.area >= MIN_AREA and projected.buffer(-2500).area >= MIN_CORE_AREA:
                geometry.append(polygon)
                area += projected.area
        if not geometry:
            continue

        name = basin_name(source["name"])
        name = ALIASES.get(name, name)
        counterparts = [
            i for i in overlaps if i < len(primary) and overlaps[i]
            and name == basin_name(primary[i]["properties"]["name"])
            and sum(polygon.area for polygon in overlaps[i]) >= 0.8 * shapes[i].area
        ]
        match = max(counterparts, key=lambda i: shapes[i].area) if counterparts else None
        sea = source["sea"]
        if sea in {"", "---", source["ocean"], "North Atlantic", "South Atlantic", "North Pacific", "South Pacific"}:
            sea = None
        if source["id"] == "2902":
            sea = "Aral Sea"
        inland = source["ocean"] == "---"
        properties = {
            "id": "grdc-" + source["id"],
            "name": source["name"].title().replace("(Also ", "(also "),
            "area": round(area / 1e6, 2),
            "ocean": "Endorheic" if inland else source["ocean"],
            "sea": sea,
            "secondarySea": None,
            "drainage": "Endorheic" if inland else "Exorheic",
            "source": "GRDC 2020",
        }
        if match is not None:
            counterpart = primary[match]["properties"]
            properties.update(name=counterpart["name"], drainageFrom=counterpart["id"])
        result = geometry[0] if len(geometry) == 1 else MultiPolygon(geometry)
        assert not result.is_empty and result.is_valid, source["id"]
        added_shapes.append(result)
        additions.append({"type": "Feature", "properties": properties, "geometry": mapping(result)})
    return {"type": "FeatureCollection", "features": additions}


if __name__ == "__main__":
    dataset = build()
    output = DATA / "river-basins-grdc-gaps.geojson"
    output.write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(dataset['features'])} GRDC basins contribute to previously uncovered map areas.")
