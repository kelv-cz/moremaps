# River Basins — source and credits

GRDC (2020): GRDC Major River Basins. Global Runoff Data Centre. 2nd, revised edition. Koblenz: Federal Institute of Hydrology (BfG).
https://grdc.bafg.de/products/basin_layers/major_rivers/

This product incorporates data from the HydroSHEDS database, © World Wildlife Fund, Inc. (2006–2013), used under license. WWF has not evaluated the data as altered and incorporated within Major River Basins of the World and gives no warranty as to accuracy, completeness, currency or suitability. Portions of HydroSHEDS incorporate intellectual property of USGS (2006–2008), NASA (2000–2005), ESRI (1992–1998), CIAT (2004–2006), UNEP-WCMC (1993), WWF (2004), Commonwealth of Australia (2007), and Her Royal Majesty and the British Crown, used under license. https://www.hydrosheds.org/

The atlas copy is simplified for display (not analytical use). 520 major river/lake basins are not complete global land drainage coverage. No invented basin names, descriptions, Wikipedia links or outflow fields.

Generate with Python 3 and shapely 2.1: python scripts/import-river-basins.py. The source archive is downloaded once; the browser reads the local GeoJSON only.

## Expanded coverage

HydroBASINS v1c, Pfafstetter level 4, derived from WWF HydroSHEDS. Lehner, B., Grill, G. (2013): Global river hydrography and network routing: baseline data and new approaches to study the world's large river systems. Hydrological Processes 27(15): 2171–2186. https://doi.org/10.1002/hyp.9740 and https://www.hydrosheds.org/products/hydrobasins. The supplemental polygons are the remaining drainage areas outside the 520 existing GRDC basins, not individually named rivers. Antarctica is excluded from HydroBASINS. The layer remains transparent outside mapped polygons. Atlas-scale boundaries are simplified and not intended for hydrological analysis. Source mirror: ArcGIS WeighedCSIs_HydroBasinL4_112024 (only original HydroBASINS geometry and identifiers/flags used).

Seam cleanup: small, narrow supplemental components matching adjacent GRDC boundaries are transferred to the corresponding named basins. The repair audits all supplemental regions, preserves GRDC metadata and verifies the mapped footprint. This is a cartographic heuristic, not a hydrological re-delineation.
