# Online data, licences and credits

| Data | Used by | Source | Terms |
|---|---|---|---|
| Sentinel-2 L2A satellite images, 10 to 20 m, 2017 onwards | LULC Generator, Map Data Extractor | Amazon open data (`sentinel-cogs`) | Free. Credit: "Contains modified Copernicus Sentinel data" |
| ESA WorldCover 2021, 10 m | LULC Generator, Map Data Extractor | ESA, through `/api/land` | CC BY 4.0. Credit: "© ESA WorldCover project 2021, contains modified Copernicus Sentinel data" |
| Terrain Tiles, about 30 m in Pakistan | Map Data Extractor | Amazon open data (`elevation-tiles-prod`), by Mapzen | Free with credit |
| Roads, buildings, places | Map Data Extractor, Housing Map | OpenStreetMap (two Overpass servers, then OpenFreeMap tiles if they do not answer) | ODbL. Credit: "© OpenStreetMap contributors" |
| Satellite and topographic basemaps | GeoTIFF Map Maker | Esri | Credit Esri and its suppliers |
| Housing societies, rents and prices | Housing Map | gharmap by Abdullah Ibn Talha, which collected listings from Graana and Zameen | The code is MIT. The listings belong to those websites, so check their terms before public or commercial use |

## How good is the automatic land cover map?

The tool learns from the ESA 2021 map and reports how well it agrees with that map on cells it did not learn from. In a Lahore test of 9.5 by 8.9 km with a February 2021 image, agreement was 84.5% (kappa 0.77). Mixed suburban areas score lower: 74.6% (kappa 0.61) for an 8 km square at 31.45 N, 74.25 E in 2026. This is agreement with another map, not accuracy on the ground.

## FPro GIS, Data Lab and the Scheme Planner

| Data or code | Used by | Source | Terms |
|---|---|---|---|
| Plant health, ground temperature, soil water and rain layers | FPro GIS | NASA GIBS (MODIS, VIIRS, SMAP, MERRA-2) | Free. Credit NASA EOSDIS |
| Daily weather | FPro GIS, Crop and Drought | NASA POWER | Free. Credit NASA POWER |
| Provinces, divisions, districts, tehsils | FPro GIS | geoBoundaries, stored in `public/boundaries` | See `scripts/build-boundaries.mjs`. Credit geoBoundaries |
| Pakistan tables | Data Lab | [pakData](https://github.com/junaidaslam2006/pakData), stored in `public/pakdata` | Credit the author. Check the terms of each table before publishing it |
| Topographic background | FPro GIS | OpenTopoMap | CC BY-SA. Credit OpenTopoMap |
| SQLite in the browser | FPro GIS (GeoPackage, MBTiles) | [sql.js](https://github.com/sql-js/sql.js) | MIT |
| Hills in the 3D view | FPro GIS | Terrain Tiles on Amazon open data, by Mapzen | Free with credit |
| Plan engine | Scheme Planner (private) | The FYP project (private) | Not stored in this repository |
| Python in the browser | Scheme Planner (private) | [Pyodide](https://pyodide.org) | MPL 2.0 |

Ideas came from [MapPosterCreator](https://github.com/k4m454k/MapPosterCreator), [mapCreator](https://github.com/sjev/mapCreator), [giscraft](https://github.com/sandraschi/giscraft) and [RustGIS](https://github.com/opengeos/RustGIS). The last two are not included: FPro has its own code for the features it took from them.
