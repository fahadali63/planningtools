import type { LucideIcon } from 'lucide-react';
import { DraftingCompass, Satellite, ChartScatter, DatabaseZap, Wheat, Layers3, ImageDown, Brush,
  Search, Calculator, Target, Ruler, Shapes, Building2, PieChart, LayoutGrid, TrendingUp, Home, Users, Wallet,
  School, Droplets, CloudRain, Umbrella, Waves, Container, TrafficCone, Gauge, ClipboardList, Footprints, Route,
  ParkingCircle, Car, Package, Banknote, Mountain, ArrowLeftRight, LineChart, CalendarClock, GanttChartSquare, Compass,
  Landmark, Network, Hammer, HandCoins,
  Map as MapIcon, PencilRuler, ShieldAlert, Activity, FolderKanban, Bell, Receipt, Stamp, UsersRound, FileStack,
  Castle, Siren, Tractor, BadgeCheck, ListChecks, MessagesSquare, Sheet, Scale, ShieldPlus, PersonStanding,
  Recycle, GitCompare, FileInput, MapPinned, Crosshair, Layers, SearchCheck, Frame, Palette, TerminalSquare, Grid3x3,
  Box, Columns3, Sun, Eye, SquareParking, Expand, Trees, TreeDeciduous, Thermometer, Wind, SunMedium, Factory, Tent,
  Bus, Handshake, Filter, BarChart3, BookOpen, Languages, Lightbulb, History, Building, DoorOpen, Navigation, Droplet,
  TriangleAlert, FileText, ScrollText, Orbit, MapPinHouse,
} from 'lucide-react';

export interface ToolDef {
  id: string;
  n: number; // number from the FPro spec
  name: string;
  short: string;
  stage: string;
  icon: LucideIcon;
  keywords: string;
  /** A tool with its own page outside the React app (maps). It has no folder in src/tools. */
  href?: string;
  /** Needs the internet for maps or satellite images. Every other tool works offline. */
  online?: boolean;
}

export interface Stage {
  id: string;
  step: number;
  title: string;
  hint: string;
  icon: LucideIcon;
}

/** Order of operations for a planning project: understand -> land -> people -> services -> movement -> build -> pay. */
export const STAGES: Stage[] = [
  { id: 'research', step: 1, title: 'Research & site', hint: 'Know the rules, survey, choose the site', icon: Compass },
  { id: 'gis', step: 2, title: 'Maps, GIS & CAD', hint: 'Read boundaries, convert files, measure', icon: MapIcon },
  { id: 'land', step: 3, title: 'Land & plots', hint: 'Measure land, check what you can build', icon: Landmark },
  { id: 'population', step: 4, title: 'Population & housing', hint: 'How many people, how many homes', icon: Users },
  { id: 'design', step: 5, title: 'Urban design', hint: 'Streets, massing, sun, public space', icon: PencilRuler },
  { id: 'services', step: 6, title: 'Services & infrastructure', hint: 'Facilities, water, drainage, sanitation', icon: Network },
  { id: 'climate', step: 7, title: 'Climate & hazards', hint: 'Heat, green, flood, earthquake, disaster', icon: ShieldAlert },
  { id: 'transport', step: 8, title: 'Transportation', hint: 'Roads, junctions, parking, trips', icon: TrafficCone },
  { id: 'sim', step: 9, title: 'Simulation lab', hint: 'Watch traffic, crowds and growth move', icon: Activity },
  { id: 'engineering', step: 10, title: 'Engineering & construction', hint: 'Quantities, cost, earthworks', icon: Hammer },
  { id: 'finance', step: 11, title: 'Finance & delivery', hint: 'Feasibility, payments, budget', icon: HandCoins },
  { id: 'manage', step: 12, title: 'Projects & reports', hint: 'Approvals, stakeholders, registers, reports', icon: FolderKanban },
];

export const TOOLS: ToolDef[] = [
  { id: 'rules-search', n: 32, name: 'Ask FPro (rules search)', short: 'Search the rules library in plain words', stage: 'research', icon: Search, keywords: 'ask search rules bylaws regulation question' },
  { id: 'sample-size', n: 30, name: 'Sample Size Calculator', short: 'Yamane and Cochran with finite correction', stage: 'research', icon: Calculator, keywords: 'survey questionnaire yamane cochran sample' },
  { id: 'site-selection', n: 31, name: 'Site Selection (AHP)', short: 'Pairwise weights, consistency ratio, site ranking', stage: 'research', icon: Target, keywords: 'ahp mcda weighted scoring criteria site suitability' },

  { id: 'land-converter', n: 1, name: 'Land Unit Converter', short: 'Marla, kanal, acre, hectare, sq ft, sq m', stage: 'land', icon: ArrowLeftRight, keywords: 'marla kanal acre hectare square feet convert area' },
  { id: 'plot-area', n: 2, name: 'Plot Area & Dimensions', short: 'Rectangular or irregular plots', stage: 'land', icon: Ruler, keywords: 'plot area irregular coordinates shoelace heron dimensions' },
  { id: 'building-envelope', n: 3, name: 'Building Envelope Checker', short: 'Height, FAR, coverage, setbacks from the library', stage: 'land', icon: Building2, keywords: 'height far coverage setback building line storeys bylaws' },
  { id: 'scheme-landuse', n: 4, name: 'Housing Scheme Land Use', short: 'Land use % and pass/fail against rules', stage: 'land', icon: PieChart, keywords: 'housing scheme open space graveyard commercial percentage saleable' },
  { id: 'plot-schedule', n: 5, name: 'Plot Schedule Builder', short: 'Plots by size, total area and share', stage: 'land', icon: LayoutGrid, keywords: 'plot schedule categories saleable' },

  { id: 'population', n: 6, name: 'Population Projection', short: 'Arithmetic, geometric, exponential, logistic', stage: 'population', icon: TrendingUp, keywords: 'census growth projection forecast logistic' },
  { id: 'housing-demand', n: 7, name: 'Housing Demand', short: 'Households, units and land needed', stage: 'population', icon: Home, keywords: 'housing need households backlog vacancy' },
  { id: 'density', n: 8, name: 'Density & Yield', short: 'Gross/net density and apartment yield', stage: 'population', icon: Users, keywords: 'density dwelling units per acre persons per hectare far apartments' },
  { id: 'affordability', n: 9, name: 'Housing Affordability', short: 'Affordable price and gap to market', stage: 'population', icon: Wallet, keywords: 'affordability income mortgage loan gap' },

  { id: 'facilities', n: 10, name: 'Facilities Requirement', short: 'Schools, health, parks by population', stage: 'services', icon: School, keywords: 'community facilities school hospital park standards population' },
  { id: 'infrastructure', n: 11, name: 'Infrastructure Demand', short: 'Water, sewage, waste, power, gas', stage: 'services', icon: Droplets, keywords: 'water sewage solid waste electricity gas demand' },
  { id: 'stormwater', n: 12, name: 'Stormwater Runoff', short: 'Rational method, before/after, storage', stage: 'services', icon: CloudRain, keywords: 'rational method runoff drainage storm detention' },
  { id: 'rainwater', n: 13, name: 'Rainwater Harvesting', short: 'Roof yield and tank size', stage: 'services', icon: Umbrella, keywords: 'rainwater harvesting tank roof' },
  { id: 'sewer-sizer', n: 14, name: 'Sewer & Drain Sizer', short: "Manning's equation, velocity checks", stage: 'services', icon: Waves, keywords: 'manning pipe sewer drain channel velocity' },
  { id: 'septic', n: 15, name: 'Septic Tank & Soak Pit', short: 'Tank volume and soak pit depth', stage: 'services', icon: Container, keywords: 'septic tank soakage pit sanitation' },

  { id: 'signal-timing', n: 16, name: 'Signal Timing Designer', short: 'Webster cycle, greens, delay, LOS', stage: 'transport', icon: TrafficCone, keywords: 'webster signal cycle green split delay los intersection' },
  { id: 'road-capacity', n: 17, name: 'Road Capacity & LOS', short: 'PCU, capacity, v/c, LOS', stage: 'transport', icon: Gauge, keywords: 'pcu capacity volume v/c level of service' },
  { id: 'traffic-count', n: 18, name: 'Traffic Count Analyzer', short: 'Peak hour, PHF, composition', stage: 'transport', icon: ClipboardList, keywords: 'traffic count peak hour factor composition directional' },
  { id: 'trip-generation', n: 19, name: 'Trip Generation', short: 'Daily and peak trips, mode split', stage: 'transport', icon: Footprints, keywords: 'trip generation rates peak mode split' },
  { id: 'geometric-design', n: 20, name: 'Road Geometric Design', short: 'Sight distance, curve radius, superelevation', stage: 'transport', icon: Route, keywords: 'stopping sight distance curve radius superelevation' },
  { id: 'parking', n: 21, name: 'Parking Demand', short: 'Required vs provided spaces', stage: 'transport', icon: ParkingCircle, keywords: 'parking requirement spaces norms' },
  { id: 'simulator', n: 22, name: 'Intersection Simulator', short: '4-arm signal junction, IDM vehicles', stage: 'transport', icon: Car, keywords: 'simulation intersection junction idm queue animation' },

  { id: 'materials', n: 23, name: 'Material Quantity Estimator', short: 'Bricks, cement, sand, steel, concrete', stage: 'engineering', icon: Package, keywords: 'material quantity bricks cement steel estimate' },
  { id: 'construction-cost', n: 24, name: 'Construction Cost Estimator', short: 'Grey structure, finishing, roads, services', stage: 'engineering', icon: Banknote, keywords: 'construction cost estimate rates' },
  { id: 'cut-fill', n: 25, name: 'Cut & Fill (grid)', short: 'Earthwork volumes from spot levels', stage: 'engineering', icon: Mountain, keywords: 'cut fill earthwork grid levels volume' },
  { id: 'eng-converter', n: 26, name: 'Engineering Unit Converter', short: 'Flow, pressure, volume, speed, load', stage: 'engineering', icon: ArrowLeftRight, keywords: 'convert units cusec psi bar gallon' },

  { id: 'feasibility', n: 27, name: 'Scheme Financial Feasibility', short: 'Cash flow, NPV, IRR, payback, sensitivity', stage: 'finance', icon: LineChart, keywords: 'feasibility npv irr cash flow payback break-even sensitivity' },
  { id: 'instalments', n: 28, name: 'Instalment & Loan Planner', short: 'Plot instalments and loan EMI tables', stage: 'finance', icon: Shapes, keywords: 'instalment emi loan schedule balloon' },
  { id: 'timeline', n: 29, name: 'Project Timeline (Gantt)', short: 'Templates for plans and approvals', stage: 'manage', icon: GanttChartSquare, keywords: 'gantt timeline schedule tasks fyp approval master plan quetta deliverables' },
  { id: 'budget', n: 36, name: 'Project Budget Tracker', short: 'Approved, committed, spent, balance', stage: 'finance', icon: Receipt, keywords: 'budget tracker expenditure balance spent heads' },
  { id: 'boq', n: 102, name: 'BOQ Builder', short: 'Bill of quantities with section abstract', stage: 'engineering', icon: Sheet, keywords: 'boq bill of quantities rates abstract cost estimate items' },

  { id: 'site-verification', n: 49, name: 'Site & LUC Verification', short: 'Checklists for site visits and LUC map vetting', stage: 'research', icon: ListChecks, keywords: 'verification checklist site visit luc vetting classification map boundary' },
  { id: 'village-profile', n: 10, name: 'Village Profile', short: 'Mauza profile: people, land, services', stage: 'research', icon: Tractor, keywords: 'village mauza rural profile abadi deh survey' },
  { id: 'scheme-status', n: 5, name: 'Scheme Status Register', short: 'Approved, under process or illegal', stage: 'research', icon: BadgeCheck, keywords: 'housing scheme status approved illegal lda list' },
  { id: 'participation', n: 9, name: 'Participation Log', short: 'Comments by theme and sentiment', stage: 'research', icon: MessagesSquare, keywords: 'participation public hearing comments objections consultation' },

  { id: 'gis-converter', n: 23, name: 'CAD/GIS Converter & Area', short: 'KML, KMZ, GeoJSON, CSV: measure and convert', stage: 'gis', icon: FileInput, keywords: 'kml kmz geojson csv convert area acres kanal google earth shapefile' },
  { id: 'site-data-pack', n: 2, name: 'Site Data Pack', short: 'Area, perimeter, centroid, UTM from a boundary', stage: 'gis', icon: MapPinned, keywords: 'site boundary data pack centroid area perimeter distances' },
  { id: 'coordinates', n: 24, name: 'Coordinates & UTM', short: 'Lat/long to UTM 42N/43N and back', stage: 'gis', icon: Crosshair, keywords: 'utm coordinates easting northing lat long dms convert 42n 43n' },
  { id: 'dxf-area', n: 25, name: 'Scheme Plan Area Statement (DXF)', short: 'Land use areas by AutoCAD layer', stage: 'gis', icon: Layers, keywords: 'dxf autocad layer area statement housing scheme layout plan' },
  { id: 'parcel-checker', n: 101, name: 'Parcel Checker', short: 'Landlocked and narrow parcels', stage: 'gis', icon: SearchCheck, keywords: 'parcel landlocked narrow subdivision land pooling check' },
  { id: 'map-layout', n: 30, name: 'Map Layout Maker', short: 'Title block, north arrow, legend, print', stage: 'gis', icon: Frame, keywords: 'map layout sheet title block legend print pdf' },
  { id: 'style-library', n: 29, name: 'Planning Style Library', short: 'Land use colours for QGIS and AutoCAD', stage: 'gis', icon: Palette, keywords: 'style colours land use qml autocad layers symbology' },
  { id: 'gis-scripts', n: 26, name: 'AutoCAD, QGIS & ArcGIS Scripts', short: 'LISP, PyQGIS and Python toolbox', stage: 'gis', icon: TerminalSquare, keywords: 'autocad lisp qgis python arcgis toolbox plugin script area marla' },

  { id: 'muraba-grid', n: 103, name: 'Murabba & Killa Calculator', short: 'Killa numbers to acres, kanal, marla', stage: 'land', icon: Grid3x3, keywords: 'murabba muraba killa acre rectangulation canal colony revenue' },
  { id: 'plot-subdivision', n: 60, name: 'Plot Subdivision Generator', short: 'Plots, roads and saleable % for a block', stage: 'land', icon: LayoutGrid, keywords: 'subdivision plots block layout saleable roads' },
  { id: 'massing', n: 57, name: 'Massing & Envelope Studio', short: '3D view of what a plot allows', stage: 'design', icon: Box, keywords: 'massing 3d envelope floors far height storeys' },
  { id: 'street-section', n: 55, name: 'Street Section Designer', short: 'Footpaths, lanes, verges to scale', stage: 'design', icon: Columns3, keywords: 'street section cross section row footpath lanes median service road' },
  { id: 'sun-shadow', n: 58, name: 'Sun & Shadow Study', short: 'Sun position and building shadows', stage: 'design', icon: Sun, keywords: 'sun shadow solar azimuth altitude orientation solstice' },
  { id: 'view-corridor', n: 64, name: 'View Corridor Check', short: 'Do buildings block a protected view?', stage: 'design', icon: Eye, keywords: 'view corridor sight line landmark minaret height' },
  { id: 'parking-layout', n: 104, name: 'Parking Layout Planner', short: 'Stalls and aisles from the bylaws', stage: 'transport', icon: SquareParking, keywords: 'parking layout stalls aisle bays car park plaza accessible motorcycle' },

  { id: 'conversion-fee', n: 105, name: 'Land Use Conversion Fee', short: 'Commercialisation fee from the rules', stage: 'land', icon: Stamp, keywords: 'conversion fee commercialisation commercialization reclassification valuation table dc rate' },
  { id: 'sdz-area', n: 106, name: 'SDZ Area Requirement', short: 'Land for growth over the horizon', stage: 'population', icon: Expand, keywords: 'sdz site development zone built up area eba growth land requirement' },
  { id: 'low-cost-housing', n: 77, name: 'Low-Cost Housing Cost Model', short: 'Unit cost, instalment, income needed', stage: 'population', icon: Home, keywords: 'low cost housing affordable unit cost instalment subsidy naya pakistan' },
  { id: 'informal-upgrading', n: 46, name: 'Informal Settlement Upgrading', short: 'Service gaps and costs for katchi abadis', stage: 'population', icon: Hammer, keywords: 'katchi abadi informal settlement upgrading slum services' },

  { id: 'green-infra', n: 82, name: 'Green Infrastructure Planner', short: 'Green per person against standards', stage: 'climate', icon: Trees, keywords: 'green infrastructure parks open space per capita standard' },
  { id: 'tree-cooling', n: 80, name: 'Urban Tree Cooling Planner', short: 'Trees for a canopy target and cooling', stage: 'climate', icon: TreeDeciduous, keywords: 'trees canopy cooling heat plantation urban forest' },
  { id: 'heat-green', n: 13, name: 'Urban Heat & Green (NDVI/LST)', short: 'Greenness and surface heat from Landsat', stage: 'climate', icon: Thermometer, keywords: 'ndvi lst land surface temperature landsat heat island' },
  { id: 'air-quality', n: 14, name: 'Air Quality & Smog Index', short: 'AQI from PM2.5, PM10, NO2, ozone', stage: 'climate', icon: Wind, keywords: 'aqi air quality smog pm2.5 pm10 pollution' },
  { id: 'rooftop-solar', n: 19, name: 'Rooftop Solar Potential', short: 'kWp, energy, payback, row spacing', stage: 'climate', icon: SunMedium, keywords: 'solar rooftop pv kwp energy payback net metering' },
  { id: 'carbon', n: 83, name: 'Plan Carbon Estimator', short: 'Embodied carbon by material', stage: 'climate', icon: Factory, keywords: 'carbon embodied co2 emissions materials cement steel' },
  { id: 'seismic', n: 88, name: 'Seismic Base Shear Check', short: 'Equivalent lateral force (BCP 2007)', stage: 'climate', icon: Activity, keywords: 'seismic earthquake zone base shear building code pakistan' },
  { id: 'evacuation-shelter', n: 84, name: 'Evacuation & Shelter', short: 'Camp area, water, latrines, exit time', stage: 'climate', icon: Tent, keywords: 'evacuation shelter relief camp flood displaced sphere' },
  { id: 'emergency-coverage', n: 85, name: 'Emergency Service Coverage', short: 'Fire and rescue station reach', stage: 'climate', icon: Siren, keywords: 'fire station rescue 1122 coverage response time emergency' },

  { id: 'transit-coverage', n: 71, name: 'Transit Coverage Analyzer', short: 'Stop catchments and line capacity', stage: 'transport', icon: Bus, keywords: 'transit bus brt metro stop catchment coverage capacity headway' },
  { id: 'ped-crossing', n: 73, name: 'Pedestrian Crossing Checker', short: 'PV² warrant and walk time', stage: 'transport', icon: Footprints, keywords: 'pedestrian crossing zebra pv2 warrant signal walk' },

  { id: 'jv-split', n: 107, name: 'Joint Venture / SPV Split', short: 'Landowner, developer, investor shares', stage: 'finance', icon: Handshake, keywords: 'joint venture spv split landowner investor developer profit share' },

  { id: 'site-finder', n: 48, name: 'Project Site Finder', short: 'Screen candidate sites against conditions', stage: 'research', icon: Filter, keywords: 'site finder screening candidate sites constraints sieve' },
  { id: 'survey-analyzer', n: 3, name: 'Survey Analyzer (Likert)', short: 'Means, RII ranking, Cronbach alpha', stage: 'research', icon: BarChart3, keywords: 'survey likert questionnaire analysis rii cronbach alpha field survey' },
  { id: 'standards', n: 52, name: 'Planning Standards Library', short: 'All standards with clause and page', stage: 'research', icon: BookOpen, keywords: 'standards library nrm norms reference' },
  { id: 'glossary', n: 53, name: 'Urdu–English Glossary', short: 'Revenue and planning terms', stage: 'research', icon: Languages, keywords: 'urdu english glossary khasra intiqal fard patwari terms translation' },
  { id: 'project-brief', n: 54, name: 'Project Idea & Brief Generator', short: 'Questions, data, tools, outputs', stage: 'research', icon: Lightbulb, keywords: 'project idea brief thesis topic research questions studio' },
  { id: 'map-slider', n: 44, name: 'Historic Map Time-Slider', short: 'Swipe between old and new maps', stage: 'gis', icon: History, keywords: 'historic map old new compare swipe time slider change' },
  { id: 'land-change', n: 4, name: 'Land Conversion Watch', short: 'Built-up area change over time', stage: 'gis', icon: TrendingUp, keywords: 'land conversion change built up area eba growth monitoring satellite' },
  { id: 'city-3d', n: 62, name: '3D City Viewer', short: 'Extrude building footprints by height', stage: 'design', icon: Building, keywords: '3d city buildings height extrude massing view' },
  { id: 'public-space', n: 63, name: 'Public Space Design Kit', short: 'Park programme, track, benches, trees', stage: 'design', icon: Trees, keywords: 'park public space plaza design programme jogging track benches' },
  { id: 'house-layout', n: 74, name: 'House Layout Planner', short: 'Do the rooms fit the footprint?', stage: 'population', icon: DoorOpen, keywords: 'house layout rooms floor plan fit covered area' },
  { id: 'housing-typology', n: 76, name: 'Housing Typology Library', short: 'Density of house and flat types', stage: 'population', icon: Building2, keywords: 'housing typology types density detached row apartment walk-up' },
  { id: 'accessibility', n: 12, name: 'Accessibility & 15-Minute Check', short: 'Walking time to nearest services', stage: 'services', icon: Navigation, keywords: 'accessibility 15 minute city walking distance nearest facility' },
  { id: 'water-network', n: 91, name: 'Water Supply Network Checker', short: 'Velocity, head loss, residual pressure', stage: 'services', icon: Droplet, keywords: 'water supply pipe network hazen williams pressure velocity' },
  { id: 'flood-screener', n: 6, name: 'Flood & Drainage Screener', short: 'Site level vs HFL and runoff increase', stage: 'climate', icon: Waves, keywords: 'flood drainage screening hfl site level runoff outfall' },
  { id: 'rain-frequency', n: 21, name: 'Flood & Rain Return Periods', short: 'Design storms by Gumbel; alert level odds', stage: 'climate', icon: CloudRain, keywords: 'rainfall return period gumbel design storm flood alert' },
  { id: 'climate-trend', n: 81, name: 'Climate Trend Viewer', short: 'Trend, significance and extension', stage: 'climate', icon: LineChart, keywords: 'climate trend temperature rainfall mann kendall projection' },
  { id: 'flood-inundation', n: 89, name: 'Flood Inundation Simulator', short: 'Flooded area and depth by water level', stage: 'climate', icon: Waves, keywords: 'flood inundation water level depth dem bathtub simulation' },
  { id: 'road-safety', n: 72, name: 'Road Safety Hotspots', short: 'EPDO ranking and crash rates', stage: 'transport', icon: TriangleAlert, keywords: 'road safety crash accident hotspot epdo black spot' },
  { id: 'corridor-sim', n: 95, name: 'Corridor Traffic Simulator', short: 'Signals, platoons and queues', stage: 'sim', icon: Car, keywords: 'corridor traffic simulation signals green wave queue cellular automaton' },
  { id: 'road-network', n: 69, name: 'Road Network Simulator', short: 'Route choice and congestion', stage: 'sim', icon: Network, keywords: 'road network assignment route choice congestion equilibrium bpr' },
  { id: 'crowd-sim', n: 98, name: 'Crowd & Evacuation Simulator', short: 'People leaving through exits', stage: 'sim', icon: PersonStanding, keywords: 'crowd evacuation simulation exits pedestrians hall' },
  { id: 'urban-growth', n: 97, name: 'Urban Growth Simulator', short: 'Compact vs ribbon growth', stage: 'sim', icon: Expand, keywords: 'urban growth sprawl simulation cellular automata ribbon development' },
  { id: 'report-builder', n: 16, name: 'Planning Report Builder', short: 'Feasibility, master plan, thesis templates', stage: 'manage', icon: FileText, keywords: 'report writer feasibility report formatter thesis master plan word document' },
  { id: 'pc1-builder', n: 40, name: 'PC-I Builder', short: 'Capital cost, contingencies, phasing', stage: 'manage', icon: ClipboardList, keywords: 'pc-i pc1 proforma development project cost planning commission' },

  { id: 'regeneration-index', n: 45, name: 'Regeneration Priority Index', short: 'Rank areas for regeneration', stage: 'design', icon: Recycle, keywords: 'regeneration renewal priority index decay inner city' },
  { id: 'walkability', n: 61, name: 'Walkability Audit', short: 'Score street segments for walking', stage: 'design', icon: PersonStanding, keywords: 'walkability audit footpath pedestrian street score' },
  { id: 'adaptive-reuse', n: 47, name: 'Adaptive Reuse Options', short: 'Compare reuse options for old buildings', stage: 'design', icon: Castle, keywords: 'adaptive reuse haveli heritage conversion options' },
  { id: 'heritage', n: 43, name: 'Heritage Inventory', short: 'Survey register of heritage buildings', stage: 'design', icon: Castle, keywords: 'heritage inventory conservation monuments walled city survey' },

  { id: 'hazard-vulnerability', n: 86, name: 'Hazard Vulnerability Index', short: 'Hazard x vulnerability / capacity', stage: 'climate', icon: ShieldAlert, keywords: 'hazard vulnerability risk index disaster capacity' },
  { id: 'damage-survey', n: 87, name: 'Post-Disaster Damage Survey', short: 'EMS-98 damage grades by building', stage: 'climate', icon: Siren, keywords: 'damage survey earthquake flood ems-98 grade building' },

  { id: 'scenario-compare', n: 96, name: 'Scenario Compare', short: 'Weighted comparison of plan scenarios', stage: 'sim', icon: GitCompare, keywords: 'scenario compare options alternatives evaluation' },

  { id: 'tender-docs', n: 115, name: 'EOI, TOR & Pre-qualification Maker', short: 'Consultant hiring documents as Word files', stage: 'manage', icon: ScrollText, keywords: 'eoi expression of interest tor terms of reference prequalification pre qualification tender procurement rfp consultant hiring bid document word docx roi' },
  { id: 'noc-tracker', n: 39, name: 'Approval & NOC Tracker', short: 'NOCs from application to receipt', stage: 'manage', icon: Stamp, keywords: 'noc approval tracker tepa wasa epa rescue lda' },
  { id: 'stakeholders', n: 41, name: 'Stakeholders & Meetings', short: 'Power-interest grid and action log', stage: 'manage', icon: UsersRound, keywords: 'stakeholder meetings power interest mendelow minutes' },
  { id: 'doc-register', n: 42, name: 'Document & Drawing Register', short: 'Sheets, revisions, issues', stage: 'manage', icon: FileStack, keywords: 'drawing register document revision transmittal' },
  { id: 'notices', n: 22, name: 'Notifications Tracker', short: 'Gazettes and objection deadlines', stage: 'manage', icon: Bell, keywords: 'notification gazette notice objection deadline' },

  { id: 'map-maker', n: 105, name: 'GeoTIFF Map Maker', short: 'Print-ready maps from GeoTIFF, shapefile, KML', stage: 'gis', icon: Layers, href: '/map-maker/', keywords: 'geotiff tif tiff raster shapefile shp zip kml geojson map sheet layout grid legend north arrow scale bar export pdf png' },
  { id: 'housing-map', n: 106, name: 'Housing Map', short: 'Lahore societies on a map: price, plot size, nearby', stage: 'population', icon: MapPinHouse, href: '/housing-map/', online: true, keywords: 'housing map lahore society scheme buy rent plot house flat portion budget price school hospital nearby metro find home ghar' },
  { id: 'lulc-generator', n: 107, name: 'LULC Generator', short: 'Automatic land use and land cover map from satellite images', stage: 'gis', icon: Satellite, online: true, keywords: 'lulc land use land cover classification satellite sentinel automatic map change detection ndvi built up urban growth worldcover random forest zameen istemal' },
  { id: 'satellite-monitor', n: 116, name: 'Satellite Monitor', short: 'Greenness, water, heat, radar, forest and population maps, compared and played over time', stage: 'gis', icon: Orbit, online: true, keywords: 'satellite monitor sentinel radar sar vv vh modis ndvi ndwi ndbi evi lst temperature heat island rainfall chirps water bodies surface water flood forest loss hansen population density correlation change detection time lapse time series earth engine geoint district tehsil dem elevation' },
  { id: 'data-extractor', n: 108, name: 'Map Data Extractor', short: 'Roads, buildings, land use, contours and images for any area', stage: 'gis', icon: DatabaseZap, online: true, keywords: 'data extractor download osm openstreetmap roads buildings contours dem elevation slope hillshade ndvi satellite shapefile geojson kml geotiff base map study area' },
  { id: 'crop-drought', n: 109, name: 'Crop, Drought & Weather Watch', short: 'Rain, drought index, soil moisture, water need and crop health', stage: 'climate', icon: Wheat, online: true, keywords: 'crop health drought spi vci ndvi irrigation water deficit evapotranspiration et0 soil moisture rainfall weather agriculture fasal khushk sali barish pani monitoring satellite analytics' },
  { id: 'fpro-gis', n: 110, name: 'FPro GIS', short: 'Full map workspace: satellite layers, boundaries and layer tools', stage: 'gis', icon: Layers3, href: '/gis', online: true, keywords: 'division district tehsil boundary ndvi evi vhi vci spi soil moisture irrigation drought pest yield satellite analyse gis qgis workbench layers buffer clip dissolve grid hexagon nearest count points attribute table wkt find places pharmacy school osm search location import export' },
  { id: 'fpro-cad', n: 114, name: 'FPro CAD', short: 'Draw and edit plans, open and save DXF, print to scale', stage: 'gis', icon: DraftingCompass, href: '/cad', keywords: 'cad autocad draw drafting dxf dwg drawing line polyline trim offset fillet dimension hatch layer plot layout plan naksha site plan setback' },
  { id: 'map-image', n: 111, name: 'Map Image Creator', short: 'One large map picture of any area, ready for QGIS', stage: 'gis', icon: ImageDown, online: true, keywords: 'map image download picture base map georeferenced world file png tiles stitch print street map' },
  { id: 'data-lab', n: 113, name: 'Pakistan Data Lab', short: 'Census, cities, crops, floods and climate, with pattern learning', stage: 'research', icon: ChartScatter, keywords: 'pakistan data census 2023 district statistics dataset machine learning regression random forest prediction pakdata mardam shumari abadi crops floods air quality poverty earthquakes' },
  { id: 'map-poster', n: 112, name: 'Map Poster Creator', short: 'Road, water and park posters of any city', stage: 'gis', icon: Brush, online: true, keywords: 'map poster city art print roads water parks colour scheme svg png presentation cover' },
];

export const toolById = (id: string) => TOOLS.find((t) => t.id === id);
/** Address of a tool: its own page for the map tools, /tools/<id> for the rest. */
export const toolPath = (t: ToolDef) => t.href ?? `/tools/${t.id}`;
export const toolsByStage = (stage: string) => TOOLS.filter((t) => t.stage === stage);
export const stageById = (id: string) => STAGES.find((s) => s.id === id)!;

export { CalendarClock };
