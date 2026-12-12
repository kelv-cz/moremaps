Moremaps Earth | Economic Zones and EEZ only
===========================================
Copy the eez-osm directory as a whole into /web/data/ on the Moremaps host.
Keep /data/countries-osm/, countries.js, zones.js and eez-sea.json in place.
This package requires the Moremaps EEZ detail loader in world.js. Serve .bin
as application/octet-stream. HTTP byte ranges are recommended. The loader
also accepts a complete file when the server ignores a byte range.

Map view uses the full cells from XYZ zoom 8. Globe view uses its own camera
and geographic footprint, with the same visible-cell and vertex budgets as
Countries. Dense globe views have regional cells. Wider views keep the
overview. The URLs v=3 and v=3-60 select the combined and sea-only layers.

Data and attribution
--------------------
Flanders Marine Institute (VLIZ), Marine Regions, World EEZ v12 (2023)
and Marine and Land Zones v4 (2024). CC BY 4.0.
https://www.marineregions.org/downloads.php
https://creativecommons.org/licenses/by/4.0/
WFS layers MarineRegions:eez and MarineRegions:eez_land, geo.vliz.be.

Land from Terrae ADM0 High 2026.10 via moremaps-osm-84MB.zip.
© OpenStreetMap contributors. https://www.openstreetmap.org/copyright
https://github.com/terraecore/world-administrative-boundaries
Derived database released under ODbL 1.0.
https://opendatacommons.org/licenses/odbl/1-0/

The marine envelopes were clipped by the detailed Moremaps land polygons.
The EEZ layer was used to filter out inland components. The land and water
parts were then dissolved by Moremaps ID for the combined view. The original
OSM package has a nominal simplification tolerance of 0.00055 degrees.
Common maritime edges use topology-aware simplification with the same
nominal setting where possible. Regional globe data are generalized further.
Territories are grouped to match the country popups. Shared and contested
waters are cartographic representations. No determination of sovereignty
is implied. This is a visualization dataset, unsuitable for navigation.

Format version 1
----------------
index.json maps x/y cells (1.40625 degrees, origin -180,-90) to block number,
byte offset, byte length and unique point count. Regional keys start with m
and group 4 by 4 cells. Each range is an independent gzip member.
Unsigned integers are base-128 varints. Signed deltas use ZigZag.
A cell contains a point count and delta-coded longitude/latitude pairs
at 1e-7 degrees. Three feature lists follow in order: land outlines,
combined zones and sea-only zones. Each counted feature starts with a
length-prefixed UTF-8 ID, then counted polygons, counted rings and counted
signed point-index deltas per ring. Rings close implicitly.
