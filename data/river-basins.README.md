# River Basins — source and credits

GRDC (2020): GRDC Major River Basins. Global Runoff Data Centre. 2nd, revised edition. Koblenz: Federal Institute of Hydrology (BfG).
https://grdc.bafg.de/products/basin_layers/major_rivers/

This product incorporates data from the HydroSHEDS database, © World Wildlife Fund, Inc. (2006–2013), used under license. WWF has not evaluated the data as altered and incorporated within Major River Basins of the World and gives no warranty as to accuracy, completeness, currency or suitability. Portions of HydroSHEDS incorporate intellectual property of USGS (2006–2008), NASA (2000–2005), ESRI (1992–1998), CIAT (2004–2006), UNEP-WCMC (1993), WWF (2004), Commonwealth of Australia (2007), and Her Royal Majesty and the British Crown, used under license. https://www.hydrosheds.org/

The atlas copy is simplified for display (not analytical use). 520 major river/lake basins are not complete global land drainage coverage. No invented basin names, descriptions, Wikipedia links or outflow fields.

Generate with Python 3 and shapely 2.1: python scripts/import-river-basins.py. The source archive is downloaded once; the browser reads the local GeoJSON only.

## Expanded coverage

HydroBASINS v1c, Pfafstetter level 4, derived from WWF HydroSHEDS. Lehner, B., Grill, G. (2013): Global river hydrography and network routing: baseline data and new approaches to study the world's large river systems. Hydrological Processes 27(15): 2171–2186. https://doi.org/10.1002/hyp.9740 and https://www.hydrosheds.org/products/hydrobasins. The supplemental polygons are the remaining drainage areas outside the 520 existing GRDC basins, not individually named rivers. Antarctica is excluded from HydroBASINS. Outside mapped polygons the layer uses the land fill described below. Atlas-scale boundaries are simplified and not intended for hydrological analysis. Source mirror: ArcGIS WeighedCSIs_HydroBasinL4_112024 (only original HydroBASINS geometry and identifiers/flags used).

## GRDC coverage gaps

The River Basins layer also loads `river-basins-grdc-gaps.geojson`. To regenerate it, run `python scripts/fill-river-basin-gaps.py` from the repository root with Shapely 2.1+ and pyproj. The script compares all 520 GRDC basins with the Tedesco layer and the GRDC basins already included in the atlas. It clips additions to uncovered areas. A component must cover at least 30 km² and retain at least 5 km² after an inward buffer of 2.5 km in the equal-area grid. This filters thin boundary differences between the sources. The popup area refers to the added portion. When the atlas already has a spatially matching basin with the same name, the added portion shares its drainage classification.

## Marine hierarchy

`secondarySea` is used for sub-seas and named open-sea subdivisions such as the HELCOM Baltic gulfs. Local bays, lagoons, fjords and straits can be shown as `coastalWater` in the popup. This information does not set the fill color. Where only a spatial estimate is available, a coastal area may describe a wider area around the outlet. Standalone marine regions are listed in `sea`.

## Land without river data

`river-basins-land.geojson` contains the country polygons dissolved into a land mask. The renderer draws existing basin fills over it so the gray is visible on uncovered land. The opacity control applies to both fills. Regenerate from the repository root with `python scripts/build-river-basins-land.py` (Shapely 2.1+). Pass `--countries PATH` to use a local copy of the published Countries JavaScript.

## Drainage Regions

`drainage-regions.geojson` groups land polygons by the final receiving ocean or inland basin. The dissolved Tedesco and GRDC polygons take precedence. Beyond their coverage, use HydroBASINS level 4 and its `NEXT_SINK` field. Classify terminal polygons using overlap with the mapped basins or coastal contact with the Natural Earth ocean polygons. Antarctica uses the Countries coastline south of 60°S as a continent-scale representation of ice drainage into the Southern Ocean. Land without a classification is gray.

Run `python scripts/build-drainage-regions.py` from the repository root with Shapely 2.1+ and pyproj to rebuild. Supply `--hydro-attributes PATH` to reuse a saved response from the HydroBASINS topology query. Boundaries are generalized for display.
