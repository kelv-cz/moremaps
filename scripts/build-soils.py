"""Build the Soil Types layer from SoilGrids 2.0 (ISRIC, CC BY 4.0).

  python scripts/build-soils.py soils.tif OUT

soils.tif is MostProbable (WRB reference groups, 250 m) as the most common group
of every 30 arc seconds. The rest works as in build-climate.py. Soils are more
broken up than climate, so small patches join their neighbours sooner. Places
without soil data, such as lakes and ice sheets, stay empty.
"""
import importlib.util, os, sys
import numpy as np, rasterio

spec = importlib.util.spec_from_file_location("zones", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build-climate.py"))
zones = importlib.util.module_from_spec(spec); sys.modules["zones"] = zones; spec.loader.exec_module(zones)
zones.LEVELS = {1: (4, 2 * zones.FINE, 1.5, 60, .03, 1000), 2: (6, zones.FINE, 1, 16, .0075, 5000)}
zones.WORLD = (.1, 1.2, 14, .13, 200)
zones.REACH = {0: 2, 1: 3, 2: 4}

if __name__ == "__main__":
    with rasterio.open(sys.argv[1]) as r: a = r.read(1); print(a.shape, r.transform, r.nodata, np.unique(a, return_counts=True))
    assert a.shape == (21600, 43200)
    zones.build(np.where(a < 30, a + 1, 0).astype(np.uint8), sys.argv[2])  # 0 means no data
