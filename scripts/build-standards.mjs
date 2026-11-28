// Builds src/data/standards.json: planning standards from ./library with source fields.
// NRM values were read from the scanned page images (pages OCR'd, tables checked visually).
// page = PDF page number; printed page number is given in the clause where different.
import fs from 'node:fs';

const DOCS = {
  NRM: { authority: 'Govt of Pakistan (Ministry of Housing & Works, Environment & Urban Affairs Division)', document: 'National Reference Manual on Planning and Infrastructure Standards (1986)', file: 'National Refrence Manual.pdf' },
  PHS22: { authority: 'Govt of Punjab (Local Government)', document: 'Punjab Private Housing Schemes Rules 2022', file: 'punjab-private-housing-schemes-rules-2022-pdf.pdf' },
  PHS14: { authority: 'Govt of Punjab (HUD&PHED) / LDA', document: 'Lahore Development Authority Private Housing Schemes Rules 2014 (amended 2017)', file: 'lahore-development-authority-private-housing-schemes-rules-2014-pdf.pdf' },
  BZR: { authority: 'LDA', document: 'LDA Building and Zoning Regulations 2019 (with amendments approved till 28-01-2020)', file: '09-02-2026-amended-building-regulations-2019-with-amendment.pdf' },
};
const out = [];
const counters = {};
function add(docKey, stem, s) {
  const d = DOCS[docKey];
  counters[stem] = (counters[stem] || 0) + 1;
  out.push({
    id: `${stem}-${String(counters[stem]).padStart(3, '0')}`,
    category: s.category,
    authority: d.authority, document: d.document, source_file: d.file,
    clause: s.clause, page: s.page ?? null, topic: s.topic,
    applies_to: { plot_size_min_marla: null, plot_size_max_marla: null, road_width_ft: null, land_use: null, area_type: null, ...(s.applies_to || {}) },
    rule_type: s.rule_type, value: s.value, unit: s.unit ?? '',
    plain_english: s.plain_english, quote: s.quote,
    ...(s.conflict ? { conflict: s.conflict } : {}),
    ...(s.note ? { note: s.note } : {}),
  });
}
const NRMN = 'Scanned document: value read from the page image; text layer is OCR.';

// ---------------------------------------------------------------- facilities (NRM chapter 6) -> used by Facilities tool
// value: { facility, population_per_unit, site_min_ha, site_max_ha, note }
const fac = (stem, clause, page, topic, value, plain, quote, extra = {}) => add('NRM', stem, { category: 'facilities', clause, page, topic, rule_type: 'table', value, unit: 'persons per facility / hectares', plain_english: plain, quote, note: NRMN, ...extra });

fac('nrm-1986-edu', 'Table 6.4 Sr.1 (printed p.109), future 1995-2005', 116, 'education - primary school',
  { facility: 'Primary school (two-section), boys/co-ed, urban', population_per_unit: 7500, site_min_ha: 0.6, site_max_ha: 1.0, site_source: 'Table 6.5 Sr.1 (PDF p.117)' },
  'One two-section primary school (boys / co-educational) per 7,500 people in urban mohallas (future column); site 0.6-1.0 ha (Table 6.5).',
  'Two Section Primary School Standard Size.');
fac('nrm-1986-edu', 'Table 6.4 Sr.1 (printed p.109), future 1995-2005', 116, 'education - primary school',
  { facility: 'Primary school (two-section), girls, urban', population_per_unit: 8200, site_min_ha: 0.6, site_max_ha: 1.0, site_source: 'Table 6.5 Sr.1 (PDF p.117)' },
  'One girls primary school per 8,200 people in urban mohallas (future column); site 0.6-1.0 ha.',
  'Two Section Primary School Standard Size.');
fac('nrm-1986-edu', 'Table 6.4 Sr.3 (printed p.109), future 1995-2005', 116, 'education - secondary school',
  { facility: 'Secondary school (four/three-section), boys, urban', population_per_unit: 23000, site_min_ha: 1.5, site_max_ha: 2.1, site_source: 'Table 6.5 Sr.5.1 (PDF p.117)' },
  'One boys secondary school (classes V-X) per 23,000 people at neighbourhood level; site 1.5-2.1 ha.',
  'Four/three Section Secondary School (Classes V-X)');
fac('nrm-1986-edu', 'Table 6.4 Sr.3 (printed p.109), future 1995-2005', 116, 'education - secondary school',
  { facility: 'Secondary school (four/three-section), girls, urban', population_per_unit: 31000, site_min_ha: 1.5, site_max_ha: 2.1, site_source: 'Table 6.5 Sr.5.1 (PDF p.117)' },
  'One girls secondary school per 31,000 people at neighbourhood level; site 1.5-2.1 ha.',
  'Four/three Section Secondary School (Classes V-X)');
add('NRM', 'nrm-1986-edu', { category: 'facilities-reference', clause: 'Table 6.5 (printed p.110)', page: 117, topic: 'education - plot sizes', rule_type: 'table',
  value: [
    { type: 'Two to four-section primary school', site_ha: '0.6-1.0' }, { type: 'One-section primary (rural)', site_ha: '0.6' }, { type: 'One-section middle (rural)', site_ha: '0.8' },
    { type: 'Secondary four/three-section (urban)', site_ha: '1.5-2.1' }, { type: 'Secondary one-section (rural)', site_ha: '2.1' },
    { type: 'Intermediate college (males)', site_ha: '3.5-4.0-4.5' }, { type: 'Intermediate college (females)', site_ha: '2.3-3.0-3.5' },
    { type: 'Degree college (males)', site_ha: '4-7-8' }, { type: 'Degree college (females)', site_ha: '3-3.5-5' },
    { type: 'Polytechnic college', site_ha: '3-5' }, { type: 'Vocational training institute', site_ha: '3-5' },
  ], unit: 'hectares', plain_english: 'Recommended site areas for schools and colleges, from 0.6 ha for a primary school to 3-8 ha for colleges.',
  quote: 'RECOMMENDED PLOT SIZES FOR EDUCATIONAL INSTITUTIONS', note: NRMN });

fac('nrm-1986-health', 'Table 6.7 Sr.2 (printed p.123), Sixth FYP objective', 130, 'health - BHU',
  { facility: 'Basic Health Unit (BHU)', population_per_unit: 10000, site_min_ha: 0.125, site_max_ha: 0.25, alt_population_medium_term: 5000 },
  'One Basic Health Unit per 10,000 people (Sixth FYP objective; 5,000 medium term); site 1,250-2,500 sq m.',
  'TABLE 6.7: STANDARDS FOR HEALTH FACILITIES');
fac('nrm-1986-health', 'Table 6.7 Sr.3 (printed p.123), Sixth FYP objective', 130, 'health - RHC',
  { facility: 'Rural Health Centre (RHC)', population_per_unit: 73000, site_min_ha: 0.6, site_max_ha: 0.6, alt_population_medium_term: 50000 },
  'One Rural Health Centre per 73,000 people (50,000 medium term); site 0.6 ha.',
  'TABLE 6.7: STANDARDS FOR HEALTH FACILITIES');
add('NRM', 'nrm-1986-health', { category: 'facilities-beds', clause: '6.2.2 (printed p.122)', page: 129, topic: 'health - hospital beds', rule_type: 'table',
  value: { medium_term_beds_per_1000: 2, long_term_beds_per_1000: 5 }, unit: 'beds per 1,000 people',
  plain_english: 'Hospital beds: medium-term target 2 beds per 1,000 people; long-term national goal 5 beds per 1,000.',
  quote: 'the medium term feasible target may be taken as 2 beds/1000 population.', note: NRMN });
add('NRM', 'nrm-1986-health', { category: 'facilities-reference', clause: 'Table 6.7 Sr.4-8 (printed p.123)', page: 130, topic: 'health - hospitals', rule_type: 'table',
  value: [
    { type: 'Tehsil/Taluka hospital', beds: '60', allocation: 'One per tehsil', site: '2 ha' },
    { type: 'District HQ hospital', beds: '100-250', allocation: 'One per district', site: '5-8 ha' },
    { type: 'General hospital', beds: '100-250', allocation: 'Large cities, in addition to DHQ', site: '3-7 ha' },
    { type: 'Teaching hospital', beds: '500-1000', allocation: 'Provincial/regional basis', site: '20-40 ha' },
    { type: 'Specialised hospital', beds: '-', allocation: 'Metropolitan cities/hill stations', site: '55-75 sq m per bed' },
  ], unit: '', plain_english: 'Hospital hierarchy: tehsil hospital 60 beds on 2 ha; DHQ 100-250 beds on 5-8 ha; teaching hospital 500-1000 beds on 20-40 ha.',
  quote: 'TABLE 6.7: STANDARDS FOR HEALTH FACILITIES', note: NRMN });

fac('nrm-1986-religion', '6.3.1 (i) (printed p.127)', 134, 'religion - Markazi mosque',
  { facility: 'Markazi (central) mosque', population_per_unit: 100000, site_min_ha: 0.35, site_max_ha: 0.38 },
  'One Markazi mosque per 100,000 people on a plot of 3,500-3,800 sq m.', 'per 100,000 population with a plot area of 3500 sq metres to 3800 sq.');
fac('nrm-1986-religion', '6.3.1 (ii) (printed p.128)', 135, 'religion - Jumma mosque',
  { facility: 'Jumma mosque (neighbourhood)', population_per_unit: 25000, site_min_ha: 0.18, site_max_ha: 0.2 },
  'One Jumma mosque per 25,000 people at neighbourhood level on a plot of 1,800-2,000 sq m.', 'neighbourhood level for 25,000 persons on a plot measuring 1800 to 2000 square metres');
fac('nrm-1986-religion', '6.3.1 (iii) (printed p.128)', 135, 'religion - Mohallah mosque',
  { facility: 'Mohallah mosque', population_per_unit: 5500, population_range: '5,000-6,000', site_min_ha: 0.06, site_max_ha: 0.07 },
  'One Mohallah mosque per 5,000-6,000 people (5,500 used) on a plot of 600-700 sq m.', 'A Mohallah Mosque for 5,000 to 6,000 persons on a plot measuring 600-700 sq. metres');

const parks = [
  ['Metropolitan city park', 2000000, 50, 70], ['City park', 400000, 12, 15], ['Community park', 100000, 4, 5], ['Neighbourhood park', 25000, 3.25, 4], ['Mohalla parks (3-8 per mohalla)', 6250, 1.6, 3.6],
];
for (const [f, pop, a, b] of parks) {
  fac('nrm-1986-park', 'Table 6.12 (printed p.138)', 145, 'open space - passive recreation', { facility: f, population_per_unit: pop, site_min_ha: a, site_max_ha: b },
    `${f}: one per ${pop.toLocaleString('en-US')} people, total ${a}-${b} ha.`, 'TABLE 6.12 PASSIVE RECREATION STANDARDS');
}
add('NRM', 'nrm-1986-park', { category: 'facilities-reference', clause: 'Table 6.12 total (printed p.138)', page: 145, topic: 'open space - total', rule_type: 'range',
  value: { min_ha_per_1000: 0.485, max_ha_per_1000: 0.862 }, unit: 'ha per 1,000 people',
  plain_english: 'All passive recreation parks together: 0.485-0.862 ha per 1,000 people.', quote: 'TABLE 6.12 PASSIVE RECREATION STANDARDS', note: NRMN });

fac('nrm-1986-public', '6.5.3 (printed p.142-143)', 149, 'public services - fire station',
  { facility: 'Fire station', population_per_unit: 100000, site_min_ha: 0.2025, site_max_ha: 0.2025 },
  'One fire station per 100,000 urban people on a site of 2,025 sq m.', 'One fire station for every 100,000 urban population', { note: NRMN + ' Site area 2,025 sq m continues on PDF p.150.' });
fac('nrm-1986-public', '6.5.7 (printed p.146)', 153, 'public services - police station',
  { facility: 'Police station (thana)', population_per_unit: 50000, site_min_ha: 0.4, site_max_ha: 0.8 },
  'One police thana (with quarters and lock-up) per 50,000 people on 0.4-0.8 ha.', 'judicial lock-up for every 50,000 Persons');
add('NRM', 'nrm-1986-public', { category: 'facilities-graveyard', clause: '6.5.9 and Table 6.23 (printed p.148)', page: 155, topic: 'graveyard', rule_type: 'table',
  value: { acres_per_1000: 0.595, pct_of_urban_area: 2.1, mortality_per_1000: 12, rotation_years: 40, grave_gross_sqft: 54 }, unit: '',
  plain_english: 'Graveyards: 0.595 acres per 1,000 people (12 deaths per 1,000 per year, 40-year rotation, 54 sq ft per grave), about 2.1% of urban area.',
  quote: 'Total area required = 54 x 480 = 25920 sq.ft. or 0.595 acres/ 1000 persons.', note: NRMN,
  conflict: 'Housing scheme rules require graveyard of min 2% of scheme area (PHS 2022, 10(1)(a)); NRM recommends 2.1% of urban area and advises against separate graveyards per scheme.' });

// ---------------------------------------------------------------- roads and traffic
add('NRM', 'nrm-1986-traffic', { category: 'pcu', clause: 'Table 7.13 (printed p.186)', page: 193, topic: 'passenger car units', rule_type: 'table',
  value: {
    urban_roads: { truck: 3.0, bus: 3.0, motorcycle: 0.75, animal_drawn: 4.0, car: 1.0, bicycle: 0.33 },
    at_signals: { truck: 1.75, bus: 2.25, motorcycle: 0.33, animal_drawn: 3.25, car: 1.0, bicycle: 0.2 },
    at_roundabouts: { truck: 2.8, bus: 2.8, motorcycle: 0.75, animal_drawn: 3.8, car: 1.0, bicycle: 0.5 },
    existing_highway: { truck: 3.0, bus: 2.5, motorcycle: 0.5, animal_drawn: 7.0, car: 1.0, bicycle: 0.5 },
  }, unit: 'PCU',
  plain_english: 'PCU on urban roads: car 1, motorcycle 0.75, bicycle 0.33, bus 3, truck 3, animal cart 4. At signals: motorcycle 0.33, bus 2.25, truck 1.75.',
  quote: 'TABLE 7.13:PASSENGER CAR EQUIVALENTS', note: NRMN + ' Rickshaw not listed in the table.' });
add('NRM', 'nrm-1986-traffic', { category: 'capacity', clause: '7.4.1 (printed p.186)', page: 193, topic: 'lane capacity', rule_type: 'table',
  value: { theoretical_min_vph: 1100, theoretical_max_vph: 1600, practical_dry_vph: 1000, practical_slippery_vph: 500 }, unit: 'vehicles per hour per lane',
  plain_english: 'A traffic lane carries 1,100-1,600 vehicles/hour in theory at 20-40 km/h; practical capacity is about 1,000 veh/h (dry) and 500 veh/h (slippery).',
  quote: 'The practical capacity of a lane is usually assessed at 1000 vehicles per hour in dry conditions', note: NRMN });
add('NRM', 'nrm-1986-roads', { category: 'road hierarchy', clause: 'Table 7.7 (printed p.174)', page: 181, topic: 'urban road hierarchy', rule_type: 'table',
  value: [
    { type: 'Primary', dual_carriageway_m: '7.0-8.0 each way', single_m: '-', note: 'Public transport facilities; restrict junctions, frontage access, on-street parking' },
    { type: 'Secondary', dual_carriageway_m: '7.0-8.0 each way', single_m: '12.0 (min 9.0) inner urban', note: 'Similar, fewer restrictions' },
    { type: 'Local distributor', dual_carriageway_m: '-', single_m: '9.0 (7.5)', note: 'Service junctions take precedence over traffic flow' },
    { type: 'Local access', dual_carriageway_m: '-', single_m: '7.5 two-way / 6.0 one-way', note: 'Restrict vehicles to walking pace' },
    { type: 'Street', dual_carriageway_m: '-', single_m: '7.0 two-way / 6.0 one-way', note: 'Emergency vehicle access; may be total ROW' },
    { type: 'Gali', dual_carriageway_m: '-', single_m: '4.5 / 3.0 (loop)', note: 'Pedestrian access only' },
  ], unit: 'metres',
  plain_english: 'Urban road hierarchy (carriageway widths): primary and secondary roads 7-8 m each way (dual); local distributor 9 m; local access 7.5 m two-way; streets 7 m; galis 3-4.5 m.',
  quote: 'TABLE 7.7: RECOMMENDED LANES & CARRIAGEWAYS URBAN ROAD HIERARCHY', note: NRMN + ' Table source: Lahore Traffic Manual, Halcrow Fox 1983.' });

// ---------------------------------------------------------------- utilities
add('NRM', 'nrm-1986-water', { category: 'water', clause: '8.1, Table 8.3 (printed p.212)', page: 219, topic: 'domestic water demand', rule_type: 'table',
  value: [
    { service: 'House connection, full plumbing (water-borne sewerage)', gpcd_min: 40, gpcd_max: 60 },
    { service: 'House connection, partial plumbing (pour-flush)', gpcd_min: 25, gpcd_max: 35 },
    { service: 'Public standposts', gpcd_min: 15, gpcd_max: 20 },
  ], unit: 'US gallons per capita per day (gpcd)',
  plain_english: 'Domestic water demand: 40-60 US gallons per person per day with full plumbing (about 150-230 litres); 25-35 with partial plumbing; 15-20 at public standposts.',
  quote: 'TABLE 8.3: DOMESTIC WATER DEMANDS', note: NRMN + ' The manual defines gpcd as US gallon per capita per day (PDF p.282).' });
add('NRM', 'nrm-1986-water', { category: 'water', clause: '8.1 (printed p.212)', page: 219, topic: 'water peak factors', rule_type: 'table',
  value: { max_day_factor: 1.5, peak_hour_factor: 2.0 }, unit: 'x',
  plain_english: 'Maximum-day demand = 1.5 x average day; peak-hour demand = 2.0 x maximum day.',
  quote: 'may be taken as 1.5. The peak hour factor', note: NRMN });
add('NRM', 'nrm-1986-waste', { category: 'solid waste', clause: '8.4.6, Table 8.10 (printed p.243)', page: 250, topic: 'solid waste standards', rule_type: 'table',
  value: { generation_kg_pcd: [0.5, 0.75, 1], density_kg_m3: [200, 250, 300], bin_kg: [25, 30, 40], landfill_acre_per_year_per_10000: [0.5, 0.75, 1] }, unit: '',
  plain_english: 'Solid waste: 0.5-0.75-1 kg per person per day; density 200-250-300 kg/m3; sanitary landfill 0.5-0.75-1 acre per year per 10,000 people.',
  quote: 'TABLE 8.10: SOLID WASTE MANAGEMENT STANDARDS', note: NRMN });

// ---------------------------------------------------------------- housing scheme planning standards (for the Land Use tool)
// value.categories: list of scheme categories with min/max %; null = not set.
add('PHS22', 'punjab-phs-2022-std', { category: 'scheme land use', clause: 'Rule 10(1)(a) Planning standards', page: 12, topic: 'housing scheme land use percentages', rule_type: 'table',
  applies_to: { land_use: 'housing_scheme' },
  value: { categories: [
    { id: 'lt40', label: 'Less than 40 kanal', minKanal: 0, maxKanal: 40, open_space: { min: null }, graveyard: { min: null }, commercial: { max: 5 }, public_buildings: { min: 1 }, plot_size: 'Max 10 marla', internal_road_ft: 30, major_road_ft: 30 },
    { id: '40to100', label: '40 to less than 100 kanal', minKanal: 40, maxKanal: 100, open_space: { min: 5 }, graveyard: { min: 2 }, commercial: { max: 5 }, public_buildings: { min: 2 }, plot_size: 'Max 1 kanal', internal_road_ft: 30, major_road_ft: 30 },
    { id: 'farm', label: 'Farm housing scheme (min 100 kanal)', minKanal: 100, maxKanal: null, open_space: { min: 7 }, graveyard: { min: 2 }, commercial: { max: 5 }, public_buildings: { min: 2 }, plot_size: 'Min 4 kanal', internal_road_ft: 40, major_road_ft: '40 (up to 300 kanal), 60 (above 300 kanal)' },
    { id: '100to300', label: '100 to less than 300 kanal', minKanal: 100, maxKanal: 300, open_space: { min: 7 }, graveyard: { min: 2 }, commercial: { max: 5 }, public_buildings: { min: 2 }, plot_size: 'Max 2 kanal', internal_road_ft: 30, major_road_ft: 80 },
    { id: '300to500', label: '300 to less than 500 kanal', minKanal: 300, maxKanal: 500, open_space: { min: 7 }, graveyard: { min: 2 }, commercial: { max: 7 }, public_buildings: { min: 3 }, plot_size: 'Max 2 kanal', internal_road_ft: 30, major_road_ft: 80 },
    { id: 'ge500', label: '500 kanal and above', minKanal: 500, maxKanal: null, open_space: { min: 7 }, graveyard: { min: 2 }, commercial: { max: 10 }, public_buildings: { min: 3 }, plot_size: 'Max 4 kanal', internal_road_ft: 30, major_road_ft: 80 },
    { id: 'apartment', label: 'Apartment housing scheme (min 25 kanal)', minKanal: 25, maxKanal: null, open_space: { min: 10 }, graveyard: { min: 2 }, commercial: { max: 5 }, public_buildings: { min: 3 }, parking: { min: 2 }, plot_size: 'Min 2 kanal block', internal_road_ft: 30, major_road_ft: 40 },
  ] }, unit: '% of scheme area',
  plain_english: 'Punjab 2022 housing scheme standards: parks/open space min 7% (5% for 40-100 kanal, 10% apartments), graveyard min 2%, commercial max 5-10%, public buildings min 1-3% depending on scheme size.',
  quote: 'Planning standards for housing scheme.- (1) The local government concerned shall ensure that a housing scheme is planned and approved',
  note: 'Table runs across PDF pages 12-13. Column alignment of the printed table was read from layout text; verify against the printed table.',
  conflict: 'LDA PHS Rules 2014 (as amended 2017) differ: commercial max 3%/5%/10%, public buildings 2-10% to 4-10%, major roads 80-150 ft.' });
add('PHS14', 'lda-phs-2014-std', { category: 'scheme land use', clause: 'Rule 10(1)(a) Planning standards (substituted 2017)', page: 8, topic: 'housing scheme land use percentages', rule_type: 'table',
  applies_to: { land_use: 'housing_scheme' },
  value: { categories: [
    { id: 'lt40', label: 'Land sub-division less than 40 kanal', minKanal: 0, maxKanal: 40, open_space: { min: null }, graveyard: { min: null }, commercial: { max: 2, note: 'not compulsory' }, public_buildings: { min: 2, max: 10, note: 'not compulsory' }, plot_size: 'Max 2 kanal', internal_road_ft: 30, major_road_ft: 30 },
    { id: '40to100', label: 'Land sub-division 40 to less than 100 kanal', minKanal: 40, maxKanal: 100, open_space: { min: 5 }, graveyard: { min: null }, commercial: { max: 3 }, public_buildings: { min: 2, max: 10 }, plot_size: 'Max 2 kanal', internal_road_ft: 30, major_road_ft: 40 },
    { id: 'farm', label: 'Farm housing scheme', minKanal: 0, maxKanal: null, open_space: { min: 5 }, graveyard: { min: 2 }, commercial: { max: 5 }, public_buildings: { min: 2, max: 10 }, plot_size: 'Min 4 kanal', internal_road_ft: 30, major_road_ft: '40 (up to 300 kanal), 60 (above 300 kanal)' },
    { id: 'lt300', label: 'Private housing scheme less than 300 kanal', minKanal: 100, maxKanal: 300, open_space: { min: 7 }, graveyard: { min: 2 }, commercial: { max: 5 }, public_buildings: { min: 2, max: 10 }, plot_size: 'Max 2 kanal', internal_road_ft: 30, major_road_ft: 80 },
    { id: '300to500', label: 'Private housing scheme 300 to 500 kanal', minKanal: 300, maxKanal: 500, open_space: { min: 7 }, graveyard: { min: 2 }, commercial: { max: 5 }, public_buildings: { min: 3, max: 10 }, plot_size: 'Max 2 kanal', internal_road_ft: 30, major_road_ft: 100 },
    { id: 'gt500', label: 'Private housing scheme above 500 kanal', minKanal: 500, maxKanal: null, open_space: { min: 7 }, graveyard: { min: 2 }, commercial: { max: 10 }, public_buildings: { min: 4, max: 10 }, plot_size: 'Max 2 kanal', internal_road_ft: 30, major_road_ft: '120 (500-1000 kanal), 150 (above 1000 kanal)' },
  ] }, unit: '% of scheme area',
  plain_english: 'LDA 2014 (amended 2017) housing scheme standards: open space min 5% (40-100 kanal, farm) or 7%, graveyard min 2%, commercial max 2-10%, public buildings 2-10% (3-10% / 4-10% for larger schemes).',
  quote: 'Planning standards for housing scheme.- (1) The Authority shall ensure that a housing scheme is planned and approved',
  note: 'Table runs across PDF pages 8-9 and is badly aligned in the PDF text; values read from layout text, verify against the printed table.',
  conflict: 'Punjab PHS Rules 2022 differ (commercial max 7% for 300-500 kanal; public buildings min 1-3%; major roads 80 ft).' });

// ---------------------------------------------------------------- parking norms (BZR 3.11) -> used by Parking tool
add('BZR', 'lda-bzr-2019-parknorm', { category: 'parking norms', clause: '3.11(a)', page: 27, topic: 'parking norms by use', rule_type: 'table',
  value: [
    { use: 'Apartment building', sqft_per_space: 1200, basis: 'covered area' },
    { use: 'Offices (govt/private), courts, commercial incl. large stores and retail shops', sqft_per_space: 1200, basis: 'covered area' },
    { use: 'Hotel / motel rooms', rooms_per_space: 6, basis: 'rooms' },
    { use: 'Hotel shopping area', sqft_per_space: 800, basis: 'floor area' },
    { use: 'Hotel office area', sqft_per_space: 1000, basis: 'floor area' },
    { use: 'Hotel restaurant, cafe, banquet', sqft_per_space: 500, basis: 'floor area' },
    { use: 'Hospital', sqft_per_space: 1400, basis: 'floor area' },
    { use: 'Exhibition hall', sqft_per_space: 1000, basis: 'floor area' },
    { use: 'Restaurants, clubs and cafes', sqft_per_space: 500, basis: 'floor area' },
    { use: 'Marriage halls, banquet halls, community centres', sqft_per_space: 500, basis: 'floor area' },
    { use: 'Cinema, theatre, concert hall', sqft_per_space: 1000 / 3, basis: 'floor area (3 spaces per 1000 sq ft)' },
    { use: 'Cultural institutions, post offices, police stations', sqft_per_space: 2000, basis: 'floor area' },
    { use: 'Schools, colleges, educational institutions', sqft_per_space: 2000, basis: 'floor area (40% for motorcycles/buses)' },
    { use: 'Hostels', rooms_per_space: 5, basis: 'rooms (plus 1 motorcycle per room)' },
  ], unit: 'sq ft of area per car space',
  plain_english: 'Car parking: 1 space per 1,200 sq ft for apartments, offices and shops; 1 per 1,400 sq ft for hospitals; 1 per 500 sq ft for restaurants and marriage halls; 3 per 1,000 sq ft for cinemas; 1 per 2,000 sq ft for schools; plus motorcycle area 16% of car parking area.',
  quote: 'One car space for1200 sq ft of covered area', note: 'Table runs across PDF pages 27-28. Exhibition hall to schools rows are on PDF p.28; their column alignment was read from PDF text.' });

fs.writeFileSync(new URL('../src/data/standards.json', import.meta.url), JSON.stringify(out, null, 2));
const by = {};
for (const s of out) by[s.document] = (by[s.document] || 0) + 1;
console.log('standards:', out.length, by);
