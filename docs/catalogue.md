# PlanKit 98-tool catalogue in FPro

This maps every tool in the PlanKit catalogue (System Blueprint and Build Roadmap) to the FPro tool that does it. FPro runs offline. Tools that would need live internet data (OpenStreetMap, Sentinel, weather feeds) were rebuilt to work from files you supply, such as KML, GeoJSON, pasted tables or satellite pixel values. The table says where that is the case.

Route: `/tools/<id>`. All 98 are covered. Some FPro tools cover two catalogue numbers, and FPro has 104 tools in all.

| # | Catalogue tool | FPro tool (id) | Note |
|---|---|---|---|
| 1 | Scheme Compliance Pre-Checker | Housing Scheme Land Use (`scheme-landuse`) | Land use % against the PHS 2022 and LDA 2014 rules |
| 2 | Site Data Pack Generator | Site Data Pack (`site-data-pack`) | From your boundary KML. No OSM download |
| 3 | Offline Field Survey Suite | Survey Analyzer (`survey-analyzer`) + Village Profile + registers | Collect in Excel or forms, analyse here |
| 4 | Land Conversion Watch | Land Conversion Watch (`land-change`) | Built-up area by year from your maps |
| 5 | Scheme Status Checker | Scheme Status Register (`scheme-status`) | Offline: record status from the authority list |
| 6 | Flood & Drainage Screener | Flood & Drainage Screener (`flood-screener`) | |
| 7 | Facilities Gap Calculator | Facilities Requirement (`facilities`) | NRM 1986 standards |
| 8 | Rules Buddy | Ask FPro (`rules-search`) + Ctrl+K phrase search | |
| 9 | Participation Tool | Participation Log (`participation`) | |
| 10 | Village Profile App | Village Profile (`village-profile`) | |
| 11 | Traffic Survey Analyzer | Traffic Count Analyzer (`traffic-count`) | |
| 12 | Accessibility & 15-Minute | Accessibility & 15-Minute Check (`accessibility`) | Straight line x detour factor |
| 13 | Urban Heat & Green Monitor | Urban Heat & Green (`heat-green`) | From Landsat pixel values |
| 14 | Air Quality & Smog | Air Quality & Smog Index (`air-quality`) | From readings you enter |
| 15 | Population & Housing Demand | Population Projection + Housing Demand | |
| 16 | Planning Report Writer | Planning Report Builder (`report-builder`) | |
| 17 | Sample Size & Questionnaire | Sample Size Calculator (`sample-size`) | |
| 18 | Parking Demand | Parking Demand (`parking`) + Parking Layout Planner | |
| 19 | Rooftop Solar Potential | Rooftop Solar Potential (`rooftop-solar`) | |
| 20 | Land Unit & Plot Calculator | Land Unit Converter + Plot Area | |
| 21 | Flood & Rain Alert Board | Flood & Rain Return Periods (`rain-frequency`) | Offline: design storms and alert-level odds from your rainfall record |
| 22 | Notifications Tracker | Notifications Tracker (`notices`) | |
| 23 | CAD/GIS Converter | CAD/GIS Converter & Area (`gis-converter`) | KML, KMZ, GeoJSON, CSV |
| 24 | Coordinates & Georeferencer | Coordinates & UTM (`coordinates`) | Datum shift not applied |
| 25 | Housing Scheme Plan Calculator | Scheme Plan Area Statement (`dxf-area`) | ASCII DXF |
| 26 | AutoCAD Planner's Toolkit | AutoCAD, QGIS & ArcGIS Scripts (`gis-scripts`) | LISP |
| 27 | QGIS Planning Plugin | same (`gis-scripts`) | PyQGIS script |
| 28 | ArcGIS Pro Toolbox | same (`gis-scripts`) | Python toolbox |
| 29 | Planning Style Library | Planning Style Library (`style-library`) | Exports QML, SCR, CSV |
| 30 | Map Layout Maker | Map Layout Maker (`map-layout`) | |
| 31 | Building Envelope | Building Envelope Checker (`building-envelope`) | |
| 32 | Infrastructure Demand | Infrastructure Demand (`infrastructure`) | |
| 33 | Construction Cost | Construction Cost Estimator | |
| 34 | Scheme Financial Feasibility | Scheme Financial Feasibility (`feasibility`) | |
| 35 | Installment & Loan | Instalment & Loan Planner (`instalments`) | |
| 36 | Project Budget Tracker | Project Budget Tracker (`budget`) | |
| 37 | Slope / Cut & Fill / Gradient | Cut & Fill (`cut-fill`) | |
| 38 | Project Planner | Project Timeline (`timeline`) | |
| 39 | Approval & NOC Tracker | Approval & NOC Tracker (`noc-tracker`) | |
| 40 | PC-I Builder | PC-I Builder (`pc1-builder`) | Capital cost part plus a section checklist |
| 41 | Stakeholder & Meetings | Stakeholders & Meetings (`stakeholders`) | |
| 42 | Document & Drawing Register | Document & Drawing Register (`doc-register`) | |
| 43 | Heritage Inventory | Heritage Inventory (`heritage`) | |
| 44 | Historic Map Time-Slider | Historic Map Time-Slider (`map-slider`) | Two aligned images |
| 45 | Regeneration Priority Index | Regeneration Priority Index (`regeneration-index`) | |
| 46 | Informal Settlement Upgrading | Informal Settlement Upgrading (`informal-upgrading`) | |
| 47 | Adaptive Reuse Feasibility | Adaptive Reuse Options (`adaptive-reuse`) | Scoring. Use Feasibility for cash flow |
| 48 | Project Site Finder | Project Site Finder (`site-finder`) | Screening of your candidate list |
| 49 | Site Verification Checker | Site & LUC Verification (`site-verification`) | |
| 50 | Site Selection (AHP) | Site Selection (`site-selection`) | |
| 51 | Feasibility Report Builder | Planning Report Builder (`report-builder`) | Feasibility template |
| 52 | Planning Standards Library | Planning Standards Library (`standards`) | |
| 53 | Urdu–English Glossary | Urdu–English Glossary (`glossary`) | |
| 54 | Project Idea & Brief Generator | Project Idea & Brief Generator (`project-brief`) | |
| 55 | Street Section Designer | Street Section Designer (`street-section`) | |
| 56 | Report Formatter & Slides | Planning Report Builder (`report-builder`) | Word and Markdown export. No slides yet |
| 57 | Massing & Envelope Studio | Massing & Envelope Studio (`massing`) | |
| 58 | Sun & Shadow Study | Sun & Shadow Study (`sun-shadow`) | |
| 59 | Density & Yield | Density & Yield (`density`) | |
| 60 | Plot Subdivision Generator | Plot Subdivision Generator (`plot-subdivision`) | |
| 61 | Walkability Audit | Walkability Audit (`walkability`) | |
| 62 | 3D City Viewer | 3D City Viewer (`city-3d`) | Axonometric from footprints |
| 63 | Public Space Design Kit | Public Space Design Kit (`public-space`) | |
| 64 | View Corridor Check | View Corridor Check (`view-corridor`) | |
| 65 | Intersection Simulator | Intersection Simulator (`simulator`) | |
| 66 | Signal Timing | Signal Timing Designer (`signal-timing`) | |
| 67 | Road Capacity & LOS | Road Capacity & LOS (`road-capacity`) | |
| 68 | Trip Generation & Impact | Trip Generation (`trip-generation`) | |
| 69 | Road Network Simulator | Road Network Simulator (`road-network`) | Demo network, editable links |
| 70 | Geometric Design | Road Geometric Design (`geometric-design`) | |
| 71 | Transit Coverage Analyzer | Transit Coverage Analyzer (`transit-coverage`) | |
| 72 | Road Safety Hotspots | Road Safety Hotspots (`road-safety`) | |
| 73 | Pedestrian Crossing Checker | Pedestrian Crossing Checker (`ped-crossing`) | |
| 74 | House Layout Planner | House Layout Planner (`house-layout`) | Fit test, not a room plan |
| 75 | Housing Affordability | Housing Affordability (`affordability`) | |
| 76 | Housing Typology Library | Housing Typology Library (`housing-typology`) | |
| 77 | Low-Cost Housing Cost Model | Low-Cost Housing Cost Model (`low-cost-housing`) | |
| 78 | Stormwater | Stormwater Runoff (`stormwater`) | |
| 79 | Rainwater Harvesting | Rainwater Harvesting (`rainwater`) | |
| 80 | Urban Tree Cooling Planner | Urban Tree Cooling Planner (`tree-cooling`) | |
| 81 | Climate Projection Viewer | Climate Trend Viewer (`climate-trend`) | Trend of your record, not model scenarios |
| 82 | Green Infrastructure Planner | Green Infrastructure Planner (`green-infra`) | |
| 83 | Plan Carbon Estimator | Plan Carbon Estimator (`carbon`) | |
| 84 | Evacuation & Shelter | Evacuation & Shelter (`evacuation-shelter`) | |
| 85 | Emergency Service Coverage | Emergency Service Coverage (`emergency-coverage`) | |
| 86 | Hazard Vulnerability Index | Hazard Vulnerability Index (`hazard-vulnerability`) | |
| 87 | Post-Disaster Damage Survey | Post-Disaster Damage Survey (`damage-survey`) | |
| 88 | Seismic Zone Lookup | Seismic Base Shear Check (`seismic`) | Zone, Ca and Cv are not in the library: enter them from BCP 2007 |
| 89 | Flood Inundation Simulator | Flood Inundation Simulator (`flood-inundation`) | |
| 90 | Material Quantity | Material Quantity Estimator (`materials`) | |
| 91 | Water Supply Network Checker | Water Supply Network Checker (`water-network`) | One path. Use EPANET for loops |
| 92 | Sewer & Drain | Sewer & Drain Sizer (`sewer-sizer`) | |
| 93 | Septic | Septic Tank & Soak Pit (`septic`) | |
| 94 | Engineering Unit Converter | Engineering Unit Converter (`eng-converter`) | |
| 95 | Corridor Traffic Simulator | Corridor Traffic Simulator (`corridor-sim`) | |
| 96 | Scenario Compare | Scenario Compare (`scenario-compare`) | |
| 97 | Urban Growth Simulator | Urban Growth Simulator (`urban-growth`) | Teaching model |
| 98 | Crowd & Evacuation Simulator | Crowd & Evacuation Simulator (`crowd-sim`) | |

## Extra tools built from your project files

These tools are not in the catalogue. They come from your own work:

- Parcel Checker
- Murabba & Killa Calculator
- Parking Layout Planner
- Land Use Conversion Fee
- SDZ Area Requirement
- Joint Venture / SPV Split
- BOQ Builder
- Plot Schedule Builder

## Not possible offline

The following need live data that an offline app cannot fetch. They work from files or numbers you supply instead:

- Live alerts for catalogue tools 21 and 14.
- Satellite downloads for tools 4 and 13.
- OpenStreetMap context for tool 2.
- Authority status lists for tools 5 and 22.
