#!/usr/bin/env python3
"""Dissolve the Countries polygons into the land mask used by River Basins."""
import argparse
import json
from pathlib import Path
from urllib.request import urlopen

from shapely import union_all
from shapely.geometry import MultiPolygon, mapping, shape

COUNTRIES_URL = "https://www.moremaps.org/data/countries.js?v=20261208-countries-en-1"
GRID = 0.00001


def build(source):
    countries = json.JSONDecoder().raw_decode(source.split("=", 1)[1].lstrip())[0]["features"]
    land = union_all([shape(feature["geometry"]) for feature in countries], grid_size=GRID)
    if land.geom_type == "Polygon":
        land = MultiPolygon([land])
    if land.geom_type != "MultiPolygon" or land.is_empty or not land.is_valid:
        raise ValueError("Invalid Countries land mask")
    return {
        "type": "MultiPolygon",
        "coordinates": [
            [[[round(x, 5), round(y, 5)] for x, y in ring] for ring in polygon]
            for polygon in mapping(land)["coordinates"]
        ],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--countries", type=Path, help="Local copy of the published Countries JavaScript")
    args = parser.parse_args()
    if args.countries:
        source = args.countries.read_text(encoding="utf-8-sig")
    else:
        with urlopen(COUNTRIES_URL, timeout=30) as response:
            source = response.read().decode("utf-8-sig")
    dataset = build(source)
    output = Path("data/river-basins-land.geojson")
    output.write_text(json.dumps(dataset, separators=(",", ":")) + "\n", encoding="utf-8")
