#!/usr/bin/env python3
"""Build a display-only multipolygon of Countries land outside the river basins."""
import argparse
import json
import re
from pathlib import Path
from urllib.request import urlopen

from shapely import STRtree, get_num_coordinates
from shapely.geometry import MultiPolygon, mapping
from shapely.ops import orient
from shapely import difference

from importlib import import_module

basin_gaps = import_module("fill-river-basin-gaps")
COUNTRIES_URL = "https://www.moremaps.org/data/countries.js?v=20261208-countries-en-1"


def country_features(source):
    # The Countries layer is published as a JavaScript variable containing JSON.
    return json.JSONDecoder().raw_decode(source.split("=", 1)[1].lstrip())[0]["features"]


def build(countries):
    parts = basin_gaps.parts
    clean = basin_gaps.clean
    grid = basin_gaps.GRID
    union = basin_gaps.union_all

    config = Path("earth-globe-options.js").read_text(encoding="utf-8")
    selected = set(json.loads(re.search(r"grdcSupplement:(\[[^\n]*?\])", config)[1]))
    grdc = [f for f in basin_gaps.features("river-basins.geojson") if f["properties"]["id"] in selected]
    if len(grdc) != len(selected):
        raise ValueError("Incomplete GRDC supplement")
    coverage = basin_gaps.features("river-basins-more.geojson") + grdc + basin_gaps.features(
        "river-basins-grdc-gaps.geojson"
    )
    basin_polygons = [polygon for feature in coverage for polygon in parts(clean(feature))]
    tree = STRtree(basin_polygons)
    land = union([clean(feature) for feature in countries], grid_size=grid)
    residual = []
    for polygon in parts(land):
        neighbors = tree.query(polygon, predicate="intersects")
        mask = union([basin_polygons[i] for i in neighbors], grid_size=grid)
        residual.extend(parts(difference(polygon, mask, grid_size=grid)))
    result = MultiPolygon([orient(polygon) for polygon in residual])
    if result.is_empty or not result.is_valid:
        raise ValueError("Invalid land gaps")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--countries", type=Path, help="Local copy of the published Countries JavaScript")
    args = parser.parse_args()
    if args.countries:
        source = args.countries.read_text(encoding="utf-8-sig")
    else:
        with urlopen(COUNTRIES_URL, timeout=30) as response:
            source = response.read().decode("utf-8-sig")
    geometry = build(country_features(source))
    output = Path("data/river-basins-land-gaps.geojson")
    # Overlay operations already snap to GRID. Remove binary float tails in JSON.
    coordinates = [
        [[[round(x, 5), round(y, 5)] for x, y in ring] for ring in polygon]
        for polygon in mapping(geometry)["coordinates"]
    ]
    dataset = {
        "type": "MultiPolygon",
        "coordinates": coordinates,
    }
    output.write_text(json.dumps(dataset, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(geometry.geoms)} land polygons, {get_num_coordinates(geometry)} coordinates")
