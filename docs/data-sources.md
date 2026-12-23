# Online data, licences and credits

| Data | Used by | Source | Terms |
|---|---|---|---|
| Sentinel-2 L2A satellite images, 10 to 20 m, 2017 onwards | LULC Generator, Map Data Extractor, Satellite Monitor | Amazon open data (`sentinel-cogs`) | Free. Credit: "Contains modified Copernicus Sentinel data" |
| ESA WorldCover 2021, 10 m | LULC Generator, Map Data Extractor, Satellite Monitor | ESA, through `/api/land` | CC BY 4.0. Credit: "© ESA WorldCover project 2021, contains modified Copernicus Sentinel data" |
| Sentinel-1 radar images, 10 m | Satellite Monitor | Amazon open data (`sentinel-s1-l1c`) | Free. Credit: "Contains modified Copernicus Sentinel data" |
| Water bodies 1984 to 2021, 30 m | Satellite Monitor | Global Surface Water 1.4 (Google storage) | Free. Credit: "Source: EC JRC/Google" and Pekel et al. 2016 |
| Tree cover, loss and gain, 30 m | Satellite Monitor | Global Forest Change 1.13 (Google storage) | CC BY 4.0. Credit Hansen et al. 2013, University of Maryland |
| Population, 30 m | Satellite Monitor | High Resolution Settlement Layer 1.5, through `/api/land` | CC BY 4.0. Credit Meta and CIESIN, Columbia University |
| Terrain Tiles, about 30 m in Pakistan | Map Data Extractor, Satellite Monitor | Amazon open data (`elevation-tiles-prod`), by Mapzen | Free with credit |
| Roads, buildings, places | Map Data Extractor, Housing Map | OpenStreetMap (two Overpass servers, then OpenFreeMap tiles if they do not answer) | ODbL. Credit: "© OpenStreetMap contributors" |
| Satellite and topographic basemaps | GeoTIFF Map Maker, FPro GIS and the area picker of the online tools | Esri | Credit Esri and its suppliers |
| Housing societies, rents and prices | Housing Map | gharmap by Abdullah Ibn Talha, which collected listings from Graana and Zameen | The code is MIT. The listings belong to those websites, so check their terms before public or commercial use |

## What the Satellite Monitor leaves out

Landsat images and their 30 m ground temperature need an account with USGS or Google, so FPro does not offer them. Radar in HV and HH is not recorded over Pakistan. Radar images are placed with the control points in each file and not corrected for ground height: against Sentinel-2 they were 15 to 60 m off in three test areas in Punjab.

## How good is the automatic land cover map?

The tool learns from the ESA 2021 map and reports how well it agrees with that map on cells it did not learn from. In a Lahore test of 9.5 by 8.9 km with a February 2021 image, agreement was 84.5% (kappa 0.77). Mixed suburban areas score lower: 74.6% (kappa 0.61) for an 8 km square at 31.45 N, 74.25 E in 2026. This is agreement with another map, not accuracy on the ground.

## FPro GIS, Data Lab and the Scheme Planner

| Data or code | Used by | Source | Terms |
|---|---|---|---|
| Plant health, ground temperature, soil water and rain layers | FPro GIS, Satellite Monitor | NASA GIBS (MODIS, VIIRS, SMAP, MERRA-2) | Free. Credit NASA EOSDIS |
| Daily weather | FPro GIS, Crop and Drought | NASA POWER | Free. Credit NASA POWER |
| Provinces, divisions, districts, tehsils | FPro GIS and the area picker of the online tools | geoBoundaries, stored in `public/boundaries` | See `scripts/build-boundaries.mjs`. Credit geoBoundaries |
| Pakistan tables | Data Lab | [pakData](https://github.com/junaidaslam2006/pakData), stored in `public/pakdata` | Credit the author. Check the terms of each table before publishing it |
| Topographic background | FPro GIS | OpenTopoMap | CC BY-SA. Credit OpenTopoMap |
| SQLite in the browser | FPro GIS (GeoPackage, MBTiles) | [sql.js](https://github.com/sql-js/sql.js) | MIT |
| Hills in the 3D view | FPro GIS | Terrain Tiles on Amazon open data, by Mapzen | Free with credit |
| Plan engine | Scheme Planner (private) | The FYP project (private) | Not stored in this repository |
| Python in the browser | Scheme Planner (private) | [Pyodide](https://pyodide.org) | MPL 2.0 |

Ideas came from [MapPosterCreator](https://github.com/k4m454k/MapPosterCreator), [mapCreator](https://github.com/sjev/mapCreator), [giscraft](https://github.com/sandraschi/giscraft) and [RustGIS](https://github.com/opengeos/RustGIS). The last two are not included: FPro has its own code for the features it took from them.
