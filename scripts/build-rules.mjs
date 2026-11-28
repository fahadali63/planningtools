// Builds src/data/rules.json from values read out of the PDFs in ./library.
// Every value here was read from the named document, clause and PDF page.
// Conventions:
//   plot_size_min_marla  = inclusive lower bound (LDA marla = 225 sq ft, Lahore)
//   plot_size_max_marla  = exclusive upper bound, unless plot_max_inclusive = true
//   road_width_ft        = minimum right of way (ROW) the rule needs; road_width_max_ft = upper bound when the rule only applies up to a ROW
//   page                 = PDF page number (as counted by a PDF reader)
import fs from 'node:fs';

const DOCS = {
  BZR: {
    authority: 'LDA',
    document: 'LDA Building and Zoning Regulations 2019 (with amendments approved till 28-01-2020)',
    file: '09-02-2026-amended-building-regulations-2019-with-amendment.pdf',
  },
  LUR14: {
    authority: 'Govt of Punjab (HUD&PHED) / LDA',
    document: 'Lahore Development Authority Land Use Rules 2014 (amended 2015)',
    file: 'lahore-development-authority-land-use-rules-2014-pdf.pdf',
  },
  LUR20: {
    authority: 'Govt of Punjab / LDA',
    document: 'Lahore Development Authority Land Use Rules 2020 (Punjab Gazette, 06-08-2020)',
    file: '2.LDA Landuse Rules_2020.pdf',
  },
  LUREG20: {
    authority: 'LDA',
    document: 'DRAFT LDA Land Use Regulations 2020',
    file: '3.LDA Land Use Regulations 2020.pdf',
  },
  MPR14: {
    authority: 'Govt of Punjab (HUD&PHED) / LDA',
    document: 'Lahore Development Authority Master Plan Rules 2014',
    file: '21.LDA_MASTER_PLAN_RULES_2014.pdf',
  },
  PLG20: {
    authority: 'Govt of Punjab (Local Government)',
    document: 'Punjab Local Governments Land Use Plan (Classification, Reclassification and Redevelopment) Rules 2020',
    file: 'The_PLG_LAND_USE_PLAN_RULES_2020.pdf',
  },
  PHS22: {
    authority: 'Govt of Punjab (Local Government)',
    document: 'Punjab Private Housing Schemes Rules 2022',
    file: 'punjab-private-housing-schemes-rules-2022-pdf.pdf',
  },
  PHS14: {
    authority: 'Govt of Punjab (HUD&PHED) / LDA',
    document: 'Lahore Development Authority Private Housing Schemes Rules 2014 (amended 2017)',
    file: 'lahore-development-authority-private-housing-schemes-rules-2014-pdf.pdf',
  },
};

const rules = [];
const counters = {};
function add(docKey, idStem, r) {
  const d = DOCS[docKey];
  counters[idStem] = (counters[idStem] || 0) + 1;
  rules.push({
    id: `${idStem}-${String(counters[idStem]).padStart(3, '0')}`,
    authority: d.authority,
    document: d.document,
    source_file: d.file,
    clause: r.clause,
    page: r.page ?? null,
    topic: r.topic,
    applies_to: {
      plot_size_min_marla: null,
      plot_size_max_marla: null,
      road_width_ft: null,
      land_use: null,
      area_type: null,
      ...(r.applies_to || {}),
    },
    rule_type: r.rule_type,
    value: r.value,
    unit: r.unit ?? '',
    plain_english: r.plain_english,
    quote: r.quote,
    ...(r.conflict ? { conflict: r.conflict } : {}),
    ...(r.note ? { note: r.note } : {}),
  });
}

const K = 20; // marla per kanal (BZR 1.1 "Kanal: means a size of land equal to 20 marlas")
const ACRE_MARLA = 9.68 * K; // BZR 1.1 acre = 9.68 kanals

// ---------------------------------------------------------------- definitions
add('BZR', 'lda-bzr-2019-def', {
  clause: '1.1 (Marlas)', page: 6, topic: 'land units', rule_type: 'text',
  value: { lahore_sqft: 225, other_punjab_sqft: 272 }, unit: 'sq ft per marla',
  plain_english: 'One marla is 225 sq ft in Lahore District and 272 sq ft in other districts of Punjab.',
  quote: 'Marlas: means a size of land equal to 225 sq.ft. (20.91 sq.m) in case of Lahore District and 272 sq.ft.',
});
add('BZR', 'lda-bzr-2019-def', {
  clause: '1.1 (Kanal)', page: 6, topic: 'land units', rule_type: 'text', value: 20, unit: 'marla per kanal',
  plain_english: 'One kanal is 20 marla.', quote: 'Kanal: means a size of land equal to 20 marlas.',
});
add('BZR', 'lda-bzr-2019-def', {
  clause: '1.1 (Acre)', page: 2, topic: 'land units', rule_type: 'text',
  value: { sqft: 43560, sqm: 4047, sqyd: 4840, kanal: 9.68 }, unit: '',
  plain_english: 'One acre is 43,560 sq ft (4,047 sq m), 4,840 sq yd or 9.68 kanal.',
  quote: 'Acre: means size of land equal to 43560 sq. ft (4047 sq.m) or 4840 sq. yards or 9.68 Kanals',
});
add('BZR', 'lda-bzr-2019-def', {
  clause: '1.1 (Floor Area Ratio)', page: 5, topic: 'FAR', rule_type: 'formula',
  value: 'FAR = aggregate covered area (excluding covered parking) / plot area', unit: 'ratio',
  plain_english: 'FAR is the total covered area of all floors (not counting covered parking) divided by the plot area.',
  quote: 'the aggregate covered area of a building or buildings (excluding the area under covered parking) on a plot divided by the total area',
});
add('BZR', 'lda-bzr-2019-def', {
  clause: '1.1 (Building Height)', page: 3, topic: 'building height', rule_type: 'text',
  value: 'Measured from crown of road to top of parapet; mumty up to 9 ft 6 in excluded', unit: 'ft',
  plain_english: 'Building height is measured from the crown (centre top) of the road to the top of the parapet wall. Stair tower (mumty) up to 9 ft 6 in, lift heads and water tanks are not counted.',
  quote: 'height of a building measured from the crown of the road to the top of the parapet wall',
});
add('BZR', 'lda-bzr-2019-def', {
  clause: '1.1 (Low Rise / Multi-Storey Building)', page: 7, topic: 'height zones', rule_type: 'text',
  value: { low_rise_below_ft: 48, medium_rise_1_ft: 90, medium_rise_2_ft: 120, high_rise_1_ft: 200, high_rise_2_ft: 300 }, unit: 'ft',
  plain_english: 'Below 48 ft is low rise. Above 48 ft is multi-storey: medium rise 1 up to 90 ft, medium rise 2 up to 120 ft, high rise 1 up to 200 ft, high rise 2 up to 300 ft, skyscraper above 300 ft.',
  quote: 'classified into medium rise 1(upto 90 feet), medium rise 2 (upto 120 feet), high rise 1(upto 200 feet), high rise 2 (upto 300 feet)',
});
add('BZR', 'lda-bzr-2019-def', {
  clause: '1.1 (Farm House)', page: 5, topic: 'farm house', rule_type: 'min', value: 4, unit: 'kanal',
  applies_to: { land_use: 'agricultural' },
  plain_english: 'A farm house needs land of at least 4 kanal in an agriculture area of the Master Plan.',
  quote: 'Farm House: means dwelling place attached to a farm on land having an area not less than four kanals',
});
add('BZR', 'lda-bzr-2019-def', {
  clause: '1.1 (Mansion / Mega Project)', page: 7, topic: 'plot categories', rule_type: 'text',
  value: { mansion_kanal_min_exclusive: 2, mansion_kanal_max: 60, mega_project_kanal_min_exclusive: 30 }, unit: 'kanal',
  plain_english: 'A mansion is a residence of more than 2 kanal up to 60 kanal. A mega project is a mainly commercial multi-storey project on more than 30 kanal.',
  quote: 'Mansion: means a large residence consisting of area more than 2 Kanal and upto maximum of 60 kanal',
});

// ---------------------------------------------------------------- residential: established built-up areas
const builtUpSetbacks = [
  [null, 5, 5, null, null, 'Not required'],
  [5, 10, 5, 5, null, 'Not required'],
  [10, 30, 10, 7, 5, 'on one side', true],
  [30, 2 * K, 10, 7, 5, 'on both sides', false, true],
  [2 * K, null, 20, 10, 10, 'on both sides'],
];
for (const [min, max, bl, rear, side, sideNote, maxIncl, minExcl] of builtUpSetbacks) {
  add('BZR', 'lda-bzr-2019-res-builtup', {
    clause: '2.1.1(b)', page: 11, topic: 'setbacks',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, road_width_ft: 25.01, land_use: 'residential', area_type: 'established_built_up', ...(maxIncl ? { plot_max_inclusive: true } : {}), ...(minExcl ? { plot_min_exclusive: true } : {}) },
    rule_type: 'table', unit: 'ft',
    value: { building_line_ft: bl, rear_ft: rear, side_ft: side, side_note: sideNote },
    plain_english: `Built-up area, road ROW above 25 ft: building line ${bl} ft, rear space ${rear ?? 'not required'}${rear ? ' ft' : ''}, side space ${side ? side + ' ft ' + sideNote : 'not required'}.`,
    quote: 'For the buildings abutting on roads having more than 25 ft (7.62 m) right of way, the mandatory open spaces shall be as follows',
  });
}
add('BZR', 'lda-bzr-2019-res-builtup', {
  clause: '2.1.1(a)', page: 11, topic: 'setbacks', rule_type: 'text',
  applies_to: { road_width_max_ft: 25, land_use: 'residential', area_type: 'established_built_up' },
  value: 'Building line as established by existing buildings; side and rear spaces as table 2.1.1(b)', unit: '',
  plain_english: 'Built-up area on roads up to 25 ft ROW: the front building line follows the existing buildings on the street; side and rear spaces follow table 2.1.1(b).',
  quote: 'the building line shall be as established by the buildings which are in existence but as far as side and rear spaces are concerned',
});
add('BZR', 'lda-bzr-2019-res-builtup', {
  clause: '2.1.2(a)', page: 11, topic: 'building height', rule_type: 'max', value: 38, unit: 'ft',
  applies_to: { road_width_max_ft: 25, land_use: 'residential', area_type: 'established_built_up' },
  plain_english: 'Built-up area, road up to 25 ft ROW: a house (not an apartment building) may be at most 38 ft high.',
  quote: 'measured from the crown of the road to the top of the parapet wall shall not exceed 38 ft',
});
add('BZR', 'lda-bzr-2019-res-builtup', {
  clause: '2.1.2(a)', page: 11, topic: 'storey height', rule_type: 'min', value: 9.5, unit: 'ft (clear height per storey)',
  applies_to: { land_use: 'residential' },
  plain_english: 'Each storey (except basement) needs at least 9 ft 6 in clear height from finished floor to underside of slab.',
  quote: 'the minimum clear height of each storey, other than the basement, shall not be less than 9-ft 6-inches (2.9m)',
});
const builtUpFar = [
  [null, 5, 85, 2.0],
  [5, 10, 80, 1.6],
  [10, K, 70, 1.5],
  [K, 2 * K, 65, 1.4],
  [2 * K, null, 60, 1.3],
];
for (const [min, max, cov, far] of builtUpFar) {
  add('BZR', 'lda-bzr-2019-res-builtup', {
    clause: '2.1.3', page: 11, topic: 'ground coverage and FAR',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, road_width_max_ft: 25, land_use: 'residential', area_type: 'established_built_up' },
    rule_type: 'table', unit: '% / ratio',
    value: { max_coverage_pct: cov, max_far: far, max_height_ft: 38, max_storeys: null },
    plain_english: `Built-up area on roads up to 25 ft ROW: maximum ground coverage ${cov}%, maximum FAR 1:${far}. Height limit 38 ft (clause 2.1.2a).`,
    quote: 'FAR and ground coverage on roads having right of way up to 25 ft (7.62m) shall be as follows',
  });
}
add('BZR', 'lda-bzr-2019-res-builtup', {
  clause: '2.1.3', page: 11, topic: 'ground coverage and FAR', rule_type: 'text',
  applies_to: { road_width_ft: 25.01, land_use: 'residential', area_type: 'established_built_up' },
  value: 'As applicable in approved schemes (2.2.3)', unit: '',
  plain_english: 'Built-up area on roads wider than 25 ft: use the approved-scheme limits in clause 2.2.3.',
  quote: 'right of way, the FAR and ground coverage shall be as applicable in approved schemes.',
});
add('BZR', 'lda-bzr-2019-res', {
  clause: '2.1.4', page: 12, topic: 'porch', rule_type: 'max', value: 20, unit: 'ft (porch length in side space)',
  applies_to: { land_use: 'residential' },
  plain_english: 'A car porch up to 20 ft long is allowed in the side space. On corner plots it goes along the longer side.',
  quote: 'Car porch not exceeding 20-ft (6.1m) in length shall be permissible in the side space.',
});
add('BZR', 'lda-bzr-2019-res', {
  clause: '2.1.5', page: 12, topic: 'toilet in rear space', rule_type: 'max', value: { area_sqft: 40, height_ft: 8 }, unit: 'sq ft / ft',
  applies_to: { land_use: 'residential' },
  plain_english: 'A toilet/bath up to 40 sq ft and 8 ft high may be built in the rear corner against the dead wall.',
  quote: 'A toilet / bathroom not exceeding 40 sq ft (3.72 sq.m) in area and 8 ft (2.44m) in height',
});

// ---------------------------------------------------------------- residential: approved schemes
const approvedSetbacks = [
  [null, 5, 5, 5, null, 'Not required'],
  [5, 10, 5, 5, null, 'Not required'],
  [10, 30, 10, 7, 5, 'on one side', true],
  [30, 2 * K, 10, 7, 5, 'on both sides', false, true],
  [2 * K, 4 * K, 20, 10, 10, 'on both sides'],
  [4 * K, null, 20, 13, 13, 'on both sides'],
];
for (const [min, max, bl, rear, side, sideNote, maxIncl, minExcl] of approvedSetbacks) {
  add('BZR', 'lda-bzr-2019-res-scheme', {
    clause: '2.2.1', page: 12, topic: 'setbacks',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, land_use: 'residential', area_type: 'approved_scheme', ...(maxIncl ? { plot_max_inclusive: true } : {}), ...(minExcl ? { plot_min_exclusive: true } : {}) },
    rule_type: 'table', unit: 'ft',
    value: { building_line_ft: bl, rear_ft: rear, side_ft: side, side_note: sideNote },
    plain_english: `Approved scheme: building line ${bl} ft, rear space ${rear} ft, side space ${side ? side + ' ft ' + sideNote : 'not required'}.`,
    quote: '2.2 Approved Schemes 2.2.1 Mandatory Open Space',
  });
}
const approvedEnvelope = [
  [null, 5, 80, 2.4, 38],
  [5, 10, 75, 2.3, 38],
  [10, K, 70, 2.8, 45],
  [K, 30, 65, 2.6, 45, true],
  [30, 2 * K, 60, 2.4, 45, false, true],
  [2 * K, null, 55, 2.2, 45],
];
for (const [min, max, cov, far, h, maxIncl, minExcl] of approvedEnvelope) {
  add('BZR', 'lda-bzr-2019-res-scheme', {
    clause: '2.2.3', page: 13, topic: 'ground coverage, FAR, height, storeys',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, land_use: 'residential', area_type: 'approved_scheme', ...(maxIncl ? { plot_max_inclusive: true } : {}), ...(minExcl ? { plot_min_exclusive: true } : {}) },
    rule_type: 'table', unit: '% / ratio / ft',
    value: { max_coverage_pct: cov, max_far: far, max_height_ft: h, max_storeys: 3, storeys_note: 'excluding basement', parking: 'Optional' },
    plain_english: `Approved scheme house: max 3 storeys (basement excluded), max ground coverage ${cov}%, max height ${h} ft, max FAR 1:${far}. Basement counts in FAR. Parking optional.`,
    quote: 'Maximum ground coverage, height and floor area ratio (FAR) shall be as described',
    note: 'Applies also to Predominantly Open Areas (clause 2.3.3) and to built-up areas on roads wider than 25 ft (2.1.2b, 2.1.3).',
  });
}
add('BZR', 'lda-bzr-2019-res-scheme', {
  clause: '2.2.3(a)', page: 13, topic: 'FAR', rule_type: 'text', value: 'Basement is included in FAR', unit: '',
  applies_to: { land_use: 'residential' },
  plain_english: 'For houses, basement floor area counts in the FAR.', quote: 'Basement is included in FAR.',
});
add('BZR', 'lda-bzr-2019-res-scheme', {
  clause: '2.7.1(a)', page: 17, topic: 'storeys', rule_type: 'max', value: 3, unit: 'storeys',
  applies_to: { land_use: 'residential' },
  plain_english: 'No house building plan is approved above 3 storeys.', quote: 'No Building Plan shall be approved more than 3 storeys.',
  conflict: 'Clause 2.2.3(b) mentions structural certificate "above 38\' (4 Storeys)", while 2.2.3 and 2.7.1(a) cap houses at 3 storeys.',
});
add('BZR', 'lda-bzr-2019-res-scheme', {
  clause: '2.2.6', page: 13, topic: 'farm house', rule_type: 'table',
  value: { min_area_kanal: 4, max_storeys: 2, max_height_ft: 30, basements: 1, max_coverage_pct: 30, coverage_cap_note: '30% of 40 kanal for land above 40 kanal' }, unit: '',
  applies_to: { plot_size_min_marla: 4 * K, land_use: 'farm_house' },
  plain_english: 'Farm house: minimum 4 kanal, max 2 storeys, max 30 ft high, one basement allowed, setbacks as for 2 kanal+ plots, max 30% ground coverage up to 40 kanal (above 40 kanal, coverage capped at 30% of 40 kanal).',
  quote: 'The number of storey(s) permissible in a farm house shall not be more than two with a maximum building height of 30ft',
});
add('BZR', 'lda-bzr-2019-res-open', {
  clause: '2.3.1', page: 14, topic: 'setbacks', rule_type: 'table',
  applies_to: { land_use: 'residential', area_type: 'predominantly_open' },
  value: [
    { frontage_ft: '< 30', rear_ft: 5, side_ft: null, side_note: 'Not required' },
    { frontage_ft: '30 to 50', rear_ft: 5, side_ft: 5, side_note: 'both sides' },
    { frontage_ft: '> 50 to 70', rear_ft: 10, side_ft: 5, side_note: 'both sides' },
    { frontage_ft: '> 70', rear_ft: 10, side_ft: 10, side_note: 'both sides' },
  ], unit: 'ft',
  plain_english: 'Predominantly open areas: building line as approved schemes (2.2.1); rear and side spaces depend on plot frontage (under 30 ft, 30-50 ft, 50-70 ft, over 70 ft).',
  quote: 'The permissible building line shall be the same as provided in section 2.2.1. The other mandatory spaces shall be as follows',
  note: 'Table row alignment read from PDF text extraction; verify against the printed table before use.',
});
add('BZR', 'lda-bzr-2019-res', {
  clause: '2.4', page: 14, topic: 'home office', rule_type: 'max', value: 25, unit: '% of floor area',
  applies_to: { land_use: 'residential' },
  plain_english: 'Up to 25% of a house floor area can be a professional office (doctor, lawyer, etc.) with permission.',
  quote: 'A part, not exceeding 25% of the floor area of a residential building can be used subject to formal permission',
});
add('BZR', 'lda-bzr-2019-res', {
  clause: '2.7 (iv)', page: 17, topic: 'grey water', rule_type: 'text', value: 'Grey water treatment plant mandatory for plots 1 kanal and above', unit: '',
  applies_to: { plot_size_min_marla: K, land_use: 'residential' },
  plain_english: 'Houses on 1 kanal or more must have a grey water treatment plant.',
  quote: 'Grey water treatment plant is mandatory for plot size 1-Kanal and above.',
});
add('BZR', 'lda-bzr-2019-res', {
  clause: '2.7 (vi)', page: 17, topic: 'rainwater recharge', rule_type: 'text', value: 'Rain water invert well for houses above 5 marla', unit: '',
  applies_to: { plot_size_min_marla: 5, plot_min_exclusive: true, land_use: 'residential' },
  plain_english: 'Houses larger than 5 marla must provide a rain water invert (recharge) well.',
  quote: 'Rain water invert wells for houses having area of more than 5 marla shall be provided to increase water aquifer level',
});
add('BZR', 'lda-bzr-2019-res', {
  clause: '2.7 (vii)', page: 17, topic: 'water tanks', rule_type: 'text', value: 'Underground and overhead tanks for houses 3 marla and above', unit: '',
  applies_to: { plot_size_min_marla: 3, land_use: 'residential' },
  plain_english: 'Houses of 3 marla and above need both an underground and an overhead water tank.',
  quote: 'Underground water tank and over head water tank shall be provided in all types ofresidential buildings having area of 3-marlas and above.',
});
add('BZR', 'lda-bzr-2019-res', {
  clause: '2.7 (xi)', page: 17, topic: 'floor height', rule_type: 'max', value: { floor_height_ft: 20, with_mezzanine_ft: 24, mezzanine_max_pct: 30 }, unit: 'ft',
  plain_english: 'Floor height (not parking floors) may be up to 20 ft; with a mezzanine of at most 30% of floor area on one floor, up to 24 ft.',
  quote: 'The Height of floor (other than parking floors) may be allowed upto 20 feet, depending on usage and structural stability.',
});

// ---------------------------------------------------------------- apartments
const apt = [
  ['Low Rise', 2 * K, 4 * K, 40, 65, null, 'G+3', 48],
  ['Medium Rise-1', 2 * K, 4 * K, 40, 65, null, 'G+6', 90],
  ['Medium Rise-2', 2 * K, 4 * K, 40, 65, 6, 'G+11', 160],
  ['High Rise-1', 4 * K, 8 * K, 60, 65, 10, 'G+14+Service Floor', 200],
  ['High Rise-2', 8 * K, 12 * K, 80, 65, 12, 'G+23+Service Floor', 300],
  ['Skyscraper', 12 * K, null, 80, 50, 'formula: 0.04 x height (ft)', 'No restriction (NOC from CAA)', null],
];
for (const [zone, min, max, row, cov, far, storeys, h] of apt) {
  add('BZR', 'lda-bzr-2019-apt', {
    clause: '2.5', page: 14, note: 'Table runs across PDF pages 14-15.', topic: 'apartment building zones',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, road_width_ft: row, land_use: 'apartment', zone },
    rule_type: 'table', unit: '% / ratio / ft',
    value: { zone, max_coverage_pct: cov, max_far: far, max_storeys: storeys, max_height_ft: h, parking: 'As per clause 3.11 by use' },
    plain_english: `Apartment ${zone}: plot ${min / K} kanal${max ? ' to under ' + max / K + ' kanal' : ' and above'}, road ROW at least ${row} ft, coverage ${cov}%, FAR ${typeof far === 'number' ? '1:' + far : far ?? 'not specified (N.A)'}, ${storeys}, height ${h ? 'up to ' + h + ' ft' : 'above 300 ft'}.`,
    quote: 'The apartment building can be allowed in earmarked apartment site(s) in approved schemes, residential plot(s) in approved schemes and areas other than approved',
    ...(zone === 'Medium Rise-2' ? { conflict: 'Apartment MR-2 height is 160 ft here (and 11.1(1)(c)(ii)) but MR-2 is 120 ft in clause 3.1.1 and the definitions.' } : {}),
  });
}
add('BZR', 'lda-bzr-2019-apt', {
  clause: '2.5(a)', page: 15, topic: 'apartment setbacks', rule_type: 'table',
  applies_to: { plot_size_min_marla: 2 * K, land_use: 'apartment' },
  value: [
    { plot: '2 kanal to < 4 kanal', building_line_ft: 30, rear_ft: 10, side_ft: 10, side_note: 'both sides' },
    { plot: '4 kanal & above', building_line_ft: 30, rear_ft: 13, side_ft: 13, side_note: 'both sides' },
  ], unit: 'ft',
  plain_english: 'Apartment buildings: building line 30 ft; rear and side spaces 10 ft (2 to under 4 kanal) or 13 ft (4 kanal and above) on both sides.',
  quote: 'Mandatory Open Space For Apartment Building shall be as follows',
});
add('BZR', 'lda-bzr-2019-apt', {
  clause: '2.5 (vi)', page: 16, topic: 'apartment height', rule_type: 'min', value: 48, unit: 'ft',
  applies_to: { land_use: 'apartment' },
  plain_english: 'An apartment building is not allowed with a height less than 48 ft.',
  quote: 'Apartment Building shall not be allowed with height less than 48 feet.',
});
add('BZR', 'lda-bzr-2019-apt', {
  clause: '2.5 (iv)', page: 16, topic: 'extra height charges', rule_type: 'text',
  value: { apartment_rs_per_sqft: 200, commercial_rs_per_sqft: 120, above_ft: 38 }, unit: 'Rs per sq ft of covered area',
  plain_english: 'Extra height charges above 38 ft: Rs 200 per sq ft of covered area for apartments, Rs 120 per sq ft for commercial buildings.',
  quote: 'Extra Height Charges above 38 feet (Rs. 200/- per sft of covered area for apartment building & Rs.120/- per sft for commercial building)',
});
add('BZR', 'lda-bzr-2019-apt', {
  clause: '2.5 (viii)', page: 16, topic: 'convenience shops in apartments', rule_type: 'text',
  value: { shop_max_sqft: 350, upto_2_kanal_shops: 1, above_2_to_8_kanal_shops: 2, max_pct_ground_floor: 5 }, unit: '',
  applies_to: { land_use: 'apartment' },
  plain_english: 'Apartments may have convenience shops on the ground floor (max 350 sq ft each): one shop up to 2 kanal, two shops above 2 up to 8 kanal; total not more than 5% of ground floor covered area, not on the road side.',
  quote: 'Optional provision of a single muhalla shop (max. area 350 sft.) on ground floor upto plot size of 2-Kanal apartment building.',
});
add('BZR', 'lda-bzr-2019-apt', {
  clause: '2.6 (ii)', page: 16, topic: 'motorcycle parking', rule_type: 'formula', value: 'motorcycle area = 0.16 x total car parking area', unit: '',
  plain_english: 'In addition to car parking, provide motorcycle parking area equal to 16% of the total car parking area.',
  quote: 'In addition to car parking space, an area equal to 16% of the total car parking area shall be provided for motor cycle.',
});

// ---------------------------------------------------------------- commercial (3.1.1)
const com = [
  ['Low Rise', 10, K, 30, 65, null, 'G+3', 50],
  ['Medium Rise-1', K, 2 * K, 40, 65, null, 'G+6', 90],
  ['Medium Rise-2', 2 * K, 4 * K, 40, 65, 6, 'G+9', 120],
  ['High Rise-1', 4 * K, 6 * K, 50, 65, 10, 'G+14+Service Floor', 200],
  ['High Rise-2', 6 * K, 12 * K, 80, 65, 12, 'G+23+Service Floor', 300],
  ['Skyscraper', 12 * K, null, 80, 50, 'formula: 0.04 x height (ft)', 'No restriction (NOC from CAA)', null],
];
for (const [zone, min, max, row, cov, far, storeys, h] of com) {
  add('BZR', 'lda-bzr-2019-com', {
    clause: '3.1.1', page: 18, note: 'Table runs across PDF pages 18-19.', topic: 'commercial building zones',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, road_width_ft: row, land_use: 'commercial', area_type: 'converted_or_commercial_road', zone },
    rule_type: 'table', unit: '% / ratio / ft',
    value: { zone, max_coverage_pct: cov, max_far: far, max_storeys: storeys, max_height_ft: h, parking: 'As per clause 3.11 by use' },
    plain_english: `Commercial (CBD, commercial roads, converted plots) ${zone}: plot ${min < K ? min + ' marla' : min / K + ' kanal'}${max ? ' to under ' + max / K + ' kanal' : ' and above'}, ROW at least ${row} ft, coverage ${cov}%, FAR ${typeof far === 'number' ? '1:' + far : far ?? 'N.A'}, ${storeys}, height ${h ? 'up to ' + h + ' ft' : 'above 300 ft'}.`,
    quote: 'Allowed Coverage, FAR, No. of Storey, Height, Plot Size and but Minimum ROW of Roadare as under',
    ...(zone === 'Low Rise' ? { conflict: 'Low Rise is "Upto 50 feet" in table 3.1.1 but "Upto 48 feet" in 11.1 and the Low Rise definition.' } : {}),
  });
}
add('BZR', 'lda-bzr-2019-com', {
  clause: '3.1.1 (Skyscraper)', page: 19, topic: 'FAR', rule_type: 'formula', value: 'FAR = 0.04 x proposed height (ft), for height above 300 ft', unit: 'ratio',
  applies_to: { land_use: 'commercial', zone: 'Skyscraper' },
  plain_english: 'Above 300 ft, FAR grows with height: FAR = 0.04 x height in feet (e.g. 400 ft gives FAR 16).',
  quote: 'Above 300 feet increase in F.A.R @ 4% Proportionate to height (e.g if height is 400 ft then F.A.R will be 400*0.04=16)',
});
add('BZR', 'lda-bzr-2019-com', {
  clause: '3.2.1 / 3.3.1', page: 19, topic: 'setbacks', rule_type: 'text', value: 'No mandatory open spaces', unit: '',
  applies_to: { land_use: 'commercial', area_type: 'civic_commercial_centre' },
  plain_english: 'Plots in the CBD and in main civic/commercial and neighbourhood centres need no mandatory open spaces (arcade level within 6 in of road).',
  quote: 'No mandatory open spaces are required in commercial /office building use in the main Civic and Commercial Centers',
});
const civic = [
  ['Low Rise', null, 4, 'G+2', 38, null, 'Not Required'],
  ['Low Rise', 4, 10, 'G+5', 72, null, 'Not Required'],
  ['Medium Rise-1', 10, 2 * K, 'G+6', 90, null, 'Not Required'],
  ['Medium Rise-2', 2 * K, 4 * K, 'G+9', 120, 5.5, 'Not Required'],
  ['High Rise-1', 4 * K, 8 * K, 'G+14+Service Floor', 200, 8, 'One car space for 1200 sft useable area'],
  ['High Rise-2', 8 * K, 12 * K, 'G+23+Service Floor', 300, 12, 'One car space for 1200 sft useable area'],
  ['Skyscraper', 12 * K, null, 'No restriction (NOC from CAA)', null, 'formula: 0.04 x height (ft)', 'One car space for 1200 sft useable area'],
];
for (const [zone, min, max, storeys, h, far, parking] of civic) {
  add('BZR', 'lda-bzr-2019-civic', {
    clause: '3.3.2', page: 19, note: 'Table runs across PDF pages 19-20.', topic: 'civic and commercial centre zones',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, land_use: 'commercial', area_type: 'civic_commercial_centre', zone },
    rule_type: 'table', unit: '',
    value: { zone, coverage: '7/8 of plot on ground floor (incl. arcade) and 3/4 on upper floors', max_coverage_pct: 87.5, upper_floor_coverage_pct: 75, max_far: far, max_storeys: storeys, max_height_ft: h, parking },
    plain_english: `Main civic/commercial centre ${zone}: ground floor coverage 7/8 of plot, upper floors 3/4, ${storeys}, height ${h ? 'up to ' + h + ' ft' : 'above 300 ft'}, FAR ${typeof far === 'number' ? '1:' + far : far ?? 'N.A'}, parking: ${parking}.`,
    quote: 'Main Civic and Commercial Centers & Neighborhood Commercial Areas',
  });
}
add('BZR', 'lda-bzr-2019-civic', {
  clause: '3.3.2(a)', page: 20, topic: 'basement', rule_type: 'max', value: 12, unit: 'ft basement depth (one basement, plots up to 1 kanal)',
  applies_to: { plot_size_max_marla: K, plot_max_inclusive: true, land_use: 'commercial', area_type: 'civic_commercial_centre' },
  plain_english: 'Commercial plots up to 1 kanal may have only one basement, at most 12 ft deep from road level.',
  quote: 'Only one basement is allowed with a maximum depth of 12ft (3.66m) from the road level for plot area up to 1 kanal.',
});
const conv = [
  [null, 5, 5, null, 'Not Required'],
  [5, 10, 5, null, 'Not Required'],
  [10, 30, 7, 5, 'on one side'],
  [30, 2 * K, 7, 5, 'on both sides', true],
  [2 * K, 4 * K, 10, 10, 'on both sides'],
  [4 * K, null, 13, 13, 'on both sides'],
];
for (const [min, max, rear, side, note, minExcl] of conv) {
  add('BZR', 'lda-bzr-2019-conv', {
    clause: '3.6.1', page: 21, topic: 'setbacks',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, land_use: 'commercial', area_type: 'converted_or_commercial_road', ...(minExcl ? { plot_min_exclusive: true } : {}) },
    rule_type: 'table', unit: 'ft',
    value: { building_line_ft: null, building_line_note: 'As specified by the Commercialization Committee', rear_ft: rear, side_ft: side, side_note: note },
    plain_english: `Converted commercial plot: building line set by the Commercialization Committee; rear space ${rear} ft; side space ${side ? side + ' ft ' + note : 'not required'}.`,
    quote: 'The building lines for all categories of converted plots shall be as specified by the Commercialization Committee.',
  });
}
add('BZR', 'lda-bzr-2019-com', {
  clause: '3.8.1', page: 22, topic: 'bus stand', rule_type: 'table',
  value: { max_height_ft: 30, max_floors: 2, max_covered_pct: 20, building_line_ft: 20, other_sides_ft: 10 }, unit: '',
  applies_to: { land_use: 'bus_stand' },
  plain_english: 'Bus/minibus stand: structures max 30 ft or 2 floors, covered area (excluding parking sheds) max 20% of plot, building line 20 ft and 10 ft on the other three sides.',
  quote: 'Covered area excluding parking sheds shall not exceed 20% of the plot area.',
});
add('BZR', 'lda-bzr-2019-com', {
  clause: '3.8.2', page: 22, note: 'Minimum area table is on PDF page 23.', topic: 'filling station', rule_type: 'table',
  value: [
    { type: 'Petrol', min_area_kanal: 1.5, min_row_ft: 80, min_front_ft: 70 },
    { type: 'CNG', min_area_kanal: 1, min_row_ft: 80, min_front_ft: 60 },
  ], unit: '',
  applies_to: { land_use: 'filling_station', road_width_ft: 80 },
  plain_english: 'Petrol pump: min 1.5 kanal, 80 ft ROW, 70 ft frontage. CNG station: min 1 kanal, 80 ft ROW, 60 ft frontage. Building line 20 ft, 5 ft on sides and rear, single storey.',
  quote: 'A minimum of 20 ft (6.1m) building line shall be provided.',
});
add('BZR', 'lda-bzr-2019-com', {
  clause: '3.8.3', page: 23, topic: 'marriage hall / theatre', rule_type: 'table',
  value: { min_plot_kanal: 4, building_line_ft: 40, rear_side_ft: 15 }, unit: '',
  applies_to: { plot_size_min_marla: 4 * K, land_use: 'assembly' },
  plain_english: 'Theatres, concert/marriage/banquet/exhibition halls and clubs need at least 4 kanal, building line 40 ft, rear and side spaces 15 ft.',
  quote: 'minimum plot size of 4 kanals with a building line of 40ft and each of the rear and side spaces of 15ft.',
});
const pub = [
  [null, K, 10, 5, 5, 65, 'Optional', true],
  [K, 2 * K, 20, 10, 10, 60, 'One drop lane in setback area', false, true],
  [2 * K, 4 * K, 25, 10, 10, 55, '1 drop lane of 10 ft'],
  [4 * K, null, 30, 13, 13, 55, 'Two drop lanes (each 10 ft wide)'],
];
for (const [min, max, bl, rear, side, cov, drop, maxIncl, minExcl] of pub) {
  add('BZR', 'lda-bzr-2019-pub', {
    clause: '3.9.1', page: 24, topic: 'public building setbacks and coverage',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, land_use: 'public_building', area_type: 'approved_scheme', ...(maxIncl ? { plot_max_inclusive: true } : {}), ...(minExcl ? { plot_min_exclusive: true } : {}) },
    rule_type: 'table', unit: 'ft / %',
    value: { building_line_ft: bl, rear_ft: rear, side_ft: side, side_note: 'on both sides', max_coverage_pct: cov, pick_drop: drop },
    plain_english: `Public building site in approved scheme: building line ${bl} ft, rear ${rear} ft, sides ${side} ft each, max coverage ${cov}%, pick and drop: ${drop}.`,
    quote: 'Regulations for Sites Reserved for Public Buildings in Approved Housing Schemes',
    note: 'Pick-and-drop column alignment read from PDF text; verify against printed table.',
  });
}
add('BZR', 'lda-bzr-2019-pub', {
  clause: '3.9.1 Note (c)', page: 24, topic: 'building height', rule_type: 'formula', value: 'Permissible height = 1.5 x ROW', unit: 'ft',
  applies_to: { land_use: 'public_building', area_type: 'residential' },
  plain_english: 'For permissible uses in residential areas, maximum height = 1.5 x road right of way.',
  quote: 'Permissible Height= 1.5 x Right of Way (ROW)',
});
const pubZones = [
  ['Low Rise', 10, K, 30, null, 'G+3', 48],
  ['Medium Rise-1', K, 2 * K, 30, null, 'G+6', 90],
  ['Medium Rise-2', 2 * K, 4 * K, 40, 5.5, 'G+9', 120],
  ['High Rise-1', 4 * K, 8 * K, 60, 8, 'G+14+Service Floor', 200],
  ['High Rise-2', 8 * K, 12 * K, 80, 12, 'G+23+Service Floor', 300],
  ['Skyscraper', 12 * K, null, 80, 'formula: 0.04 x height (ft)', 'No restriction (NOC from CAA)', null],
];
for (const [zone, min, max, row, far, storeys, h] of pubZones) {
  add('BZR', 'lda-bzr-2019-pub', {
    clause: '3.9.2', page: 25, topic: 'public building height zones',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, road_width_ft: row, land_use: 'public_building', zone },
    rule_type: 'table', unit: '',
    value: { zone, max_far: far, max_storeys: storeys, max_height_ft: h, row_note: 'ROW condition does not apply to designated public building sites' },
    plain_english: `Public building ${zone}: ${storeys}, height ${h ? 'up to ' + h + ' ft' : 'above 300 ft'}, FAR ${typeof far === 'number' ? '1:' + far : far ?? 'N.A'}, plot ${min < K ? min + ' marla' : min / K + ' kanal'}${max ? ' to under ' + max / K + ' kanal' : '+'}, ROW ${row} ft (for converted sites).`,
    quote: 'In case of designated public building sites, the condition of width of road, mentioned at clause 3.9.2 shall not be applicable.',
    note: 'Plot-size and ROW columns of table 3.9.2 are misaligned in the PDF text; verify against printed table.',
  });
}

// ---------------------------------------------------------------- industrial
const indA = [
  [null, K, 10, 5, 5, true],
  [K, 4 * K, 20, 13, 13, false, true],
  [4 * K, ACRE_MARLA, 30, 13, 13],
  [ACRE_MARLA, 5 * ACRE_MARLA, 50, 20, 20],
  [5 * ACRE_MARLA, null, 70, 20, 20],
];
for (const [min, max, front, rear, side, maxIncl, minExcl] of indA) {
  add('BZR', 'lda-bzr-2019-ind', {
    clause: '4.1.1', page: 30, topic: 'industrial setbacks, FAR, coverage',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, land_use: 'industrial', area_type: 'approved_scheme', ...(maxIncl ? { plot_max_inclusive: true } : {}), ...(minExcl ? { plot_min_exclusive: true } : {}) },
    rule_type: 'table', unit: 'ft / ratio / %',
    value: { building_line_ft: front, rear_ft: rear, side_ft: side, side_note: 'both sides', max_far: 2, max_coverage_pct: 55, max_height_ft: 90 },
    plain_english: `Industrial estate / approved scheme: front ${front} ft, rear ${rear} ft, sides ${side} ft each, max FAR 1:2, max coverage 55%, max height 90 ft (Mid Rise-1, clause 4.1.2).`,
    quote: 'Industrial Estates and Industrial Areas in Approved Schemes and Areas Declared as Industrial Zone in the Master Plan',
  });
}
const indB = [
  [null, 10, 5, 5, 5, 65],
  [10, K, 10, 5, 5, 60, true],
  [K, 2 * K, 15, 7, 7, 55, true, true],
  [2 * K, 4 * K, 20, 13, 13, 55, false, true],
  [4 * K, ACRE_MARLA, 30, 13, 13, 55],
  [ACRE_MARLA, 5 * ACRE_MARLA, 50, 20, 20, 55],
  [5 * ACRE_MARLA, null, 70, 20, 20, 55],
];
for (const [min, max, front, rear, side, cov, maxIncl, minExcl] of indB) {
  add('BZR', 'lda-bzr-2019-ind', {
    clause: '4.2.1', page: 30, topic: 'industrial setbacks, FAR, coverage',
    applies_to: { plot_size_min_marla: min, plot_size_max_marla: max, land_use: 'industrial', area_type: 'established_built_up', ...(maxIncl ? { plot_max_inclusive: true } : {}), ...(minExcl ? { plot_min_exclusive: true } : {}) },
    rule_type: 'table', unit: 'ft / ratio / %',
    value: { building_line_ft: front, rear_ft: rear, side_ft: side, side_note: 'both sides', max_far: 2, max_coverage_pct: cov, max_height_ft: 48 },
    plain_english: `Industrial zone in built-up area: front ${front} ft, rear ${rear} ft, sides ${side} ft each, FAR 1:2, coverage ${cov}%, max height 48 ft (clause 4.2.2).`,
    quote: 'Industrial Zones in Established Built-Up Areas',
  });
}
add('BZR', 'lda-bzr-2019-ind', {
  clause: '4.4', page: 31, topic: 'parking', rule_type: 'text', value: 'Optional as per requirements', unit: '',
  applies_to: { land_use: 'industrial' }, plain_english: 'Parking for industrial plots is optional as per requirements.',
  quote: '4.4 Parking Optional as per requirements.',
});

// ---------------------------------------------------------------- chapter 5
add('BZR', 'lda-bzr-2019-gen', {
  clause: '5.1.1(a)(iv)', page: 32, topic: 'road width', rule_type: 'min', value: 30, unit: 'ft ROW',
  plain_english: 'Where the Master Plan or scheme gives no ROW, a road must be at least 30 ft wide (other cases).',
  quote: 'Not less than 30 ft (9.15 m) in all other cases.',
});
add('BZR', 'lda-bzr-2019-park', {
  clause: '5.7.2', page: 43, topic: 'parking floor height', rule_type: 'min', value: 8, unit: 'ft',
  plain_english: 'Parking floors need at least 8 ft height.', quote: 'Minimum height of parking floors shall not be less than 8 ft (2.44m).',
});
add('BZR', 'lda-bzr-2019-park', {
  clause: '5.7.3', page: 43, topic: 'parking geometry', rule_type: 'table',
  value: {
    car: { stall_width_ft: 8, stall_length_ft: 16, turning_radius_ft: 20, lot_turning_radius_ft: 17.5, ramp_one_way_ft: 10, ramp_two_way_ft: 18, ramp_gradient: '1:10 (max 1:5 with 8 ft transitions)', aisle_one_way_90_ft: 16, aisle_one_way_lt90_ft: 14, aisle_two_way_ft: 18 },
    motorcycle: { stall_width_ft: 2.5, stall_length_ft: 6, turning_radius_ft: 6, ramp_one_way_ft: 3, ramp_two_way_ft: 6, aisle_ft: 6 },
  }, unit: 'ft',
  plain_english: 'Car stall 8 x 16 ft; aisle 16 ft one-way 90 degree, 14 ft less than 90 degree, 18 ft two-way; ramp 10 ft one-way / 18 ft two-way at 1:10 (max 1:5 with transitions). Motorcycle stall 2.5 x 6 ft.',
  quote: 'Configuration of parking spaces and drive way etc shall conform to the following minimum standards',
});
add('BZR', 'lda-bzr-2019-park', {
  clause: '5.7.6(l)', page: 44, topic: 'mechanical parking', rule_type: 'max', value: 40, unit: '% of required car parking',
  plain_english: 'Mechanical parking may be at most 40% of required car parking; 60% must be conventional.',
  quote: 'it shall not constitute more than 40% of the total car parking space required for the building.',
});
add('BZR', 'lda-bzr-2019-park', {
  clause: '5.7.9', page: 45, topic: 'parking incentive', rule_type: 'table',
  value: [{ extra_parking_pct: 10, fee_reduction_pct: 10 }, { extra_parking_pct: 20, fee_reduction_pct: 20 }], unit: '%',
  plain_english: '10% more parking than required gives 10% off the building plan fee; 20% more gives 20% off.',
  quote: 'If the car parking spaces are 10% more than the requirement then the building plan fee shall be reduced by 10%.',
});
add('BZR', 'lda-bzr-2019-park', {
  clause: '5.7.10', page: 45, topic: 'accessible parking', rule_type: 'min', value: { spaces_per_20_to_50: 1, car_space_width_ft: 12, aisle_in: 48, motorcycle_space_width_ft: 6 }, unit: '',
  plain_english: 'For 20 to 50 parking spaces, reserve at least one accessible space; accessible car space at least 12 ft wide (incl. 48 in aisle).',
  quote: 'For car parking places requiring a minimum of twenty and maximum of fifty parking spaces, at least one deicated parking space shall be reserved',
});
add('BZR', 'lda-bzr-2019-gen', {
  clause: '5.8', page: 46, topic: 'tree plantation', rule_type: 'table',
  value: [
    { plot: '5 to < 10 marla', trees: 1 },
    { plot: '10 marla to < 1 kanal', trees: 2 },
    { plot: '1 to < 2 kanal', trees: 3 },
    { plot: '2 kanal and above', trees: 4 },
  ], unit: 'trees',
  plain_english: 'Trees to plant on a plot: 1 (5-10 marla), 2 (10 marla-1 kanal), 3 (1-2 kanal), 4 (2 kanal+).',
  quote: 'Proposed building plan will also ensure the space for tree plantation as per the plot size given below',
});
add('BZR', 'lda-bzr-2019-gen', {
  clause: '5.7.1(a)', page: 43, topic: 'parking floor area', rule_type: 'text',
  value: 'Gross floor area for parking excludes plant rooms, AC plant, substation, prayer space (max 5% of covered area)', unit: '',
  plain_english: 'When working out parking, leave out plant rooms, AC plant, electric substation and prayer space (prayer up to 5% of covered area).',
  quote: 'the gross floor area shall not include the area of mechanical plant rooms, air conditioning plants, electric substation, space provided for prayer',
});
add('BZR', 'lda-bzr-2019-zone', {
  clause: '11.1(1)', page: 82, topic: 'height zones', rule_type: 'table',
  value: [
    { zone: 'Low Rise', max_height_ft: 48 },
    { zone: 'Mid Rise-1', max_height_ft: 90 },
    { zone: 'Mid Rise-2', max_height_ft: 120, note: 'up to 160 ft for residential apartments' },
    { zone: 'High Rise-1', max_height_ft: 200 },
    { zone: 'High Rise-2', max_height_ft: 300 },
    { zone: 'Skyscraper', max_height_ft: null, note: 'above 300 ft' },
  ], unit: 'ft',
  plain_english: 'Height zones: Low Rise up to 48 ft, Mid Rise-1 up to 90 ft, Mid Rise-2 up to 120 ft (160 ft for apartments), High Rise-1 up to 200 ft, High Rise-2 up to 300 ft, Skyscraper above 300 ft.',
  quote: '(a) Low Rise (Upto 48 feet); (b) Mid Rise-1 (Upto 90 feet); (c) (i) Mid Rise-2 (Upto 120 feet)',
});
add('BZR', 'lda-bzr-2019-zone', {
  clause: '11.1(3)', page: 82, topic: 'height zones', rule_type: 'text', value: 'Owner may opt for any lower zone', unit: '',
  plain_english: 'If a plot qualifies for a higher height zone, the owner may choose any lower zone.',
  quote: 'In case the area of plot(s) falls in higher zone, the owner /developer is allowed to opt for any lower zone/category.',
});
add('BZR', 'lda-bzr-2019-zone', {
  clause: '11.2(1) Sr. 5', page: 83, topic: 'height zones', rule_type: 'max', value: 48, unit: 'ft',
  applies_to: { land_use: 'residential' },
  plain_english: 'Residential plots fall in the Low Rise (48 ft) height zone.',
  quote: 'Residential Plots Low Rise (48 ft)',
  conflict: 'Table 2.2.3 caps houses at 38-45 ft and 3 storeys; 11.2 places residential plots in Low Rise (48 ft). Use the lower plot-specific value from 2.2.3.',
});

// ---------------------------------------------------------------- Land use rules 2014 / 2020
add('LUR14', 'lda-lur-2014', {
  clause: 'Rule 4(b) (residential permissible uses)', page: 5, topic: 'permissible uses - minimum plot size', rule_type: 'table',
  value: [
    { use: 'dispensary', min_kanal: 1 }, { use: 'hospital', min_kanal: 6 }, { use: 'place of worship', min_kanal: 1 },
  ], unit: 'kanal', applies_to: { land_use: 'residential' },
  plain_english: 'In residential areas (permissible uses): dispensary needs at least 1 kanal, hospital at least 6 kanal.',
  quote: 'dispensary (not less than 1 kanal) and hospital (not less than 6 kanal)',
  conflict: 'DRAFT LDA Land Use Regulations 2020 allow hospital in residential area on min 2 kanal (Lahore) / 1 kanal (other districts).',
});
add('LUR14', 'lda-lur-2014', {
  clause: 'Rule 28(1)', page: 15, topic: 'conversion fee', rule_type: 'table',
  value: [
    { case: 'List A approved roads', rate: '20% of commercial value' },
    { case: 'Reclassification: residential/agri/peri-urban to commercial', rate: '20% of commercial value' },
    { case: 'Reclassification: to industrial/institutional/intercity service', rate: '10% of commercial value' },
    { case: 'Reclassification: institutional/industrial to commercial', rate: '10% of commercial value' },
    { case: 'Peri-urban declaration: agriculture to residential', rate: '5% of residential value' },
    { case: 'Peri-urban declaration: agriculture to commercial', rate: '20% of commercial value' },
    { case: 'Peri-urban declaration: agriculture to industrial/institutional', rate: '10% of commercial value' },
    { case: 'Permissible uses', rate: '20% of commercial value' },
  ], unit: '% of valuation table value',
  plain_english: 'Conversion fee is a % of the valuation-table value of the whole area owned: 20% for commercial conversions, 10% for industrial/institutional, 5% for agriculture to residential on peri-urban declaration.',
  quote: '20% of the commercial value of the total area of ownership, as provided in the valuation table.',
  conflict: 'LDA Land Use Rules 2020 use 20% for most of these cases (e.g. agriculture to residential 20% of residential value; to industrial/institutional 20% of intended-use value).',
});
add('LUR14', 'lda-lur-2014', {
  clause: 'Rule 31(5)(d),(g)', page: 18, topic: 'temporary commercialization', rule_type: 'table',
  value: { setback_ft_above_7_marla: 10, setback_ft_upto_7_marla: 5, min_road_width_ft: 20, max_share_of_road_properties_pct: 20, annual_fee_pct: 1.25, annual_fee_pct_education_health: 0.625 }, unit: '',
  plain_english: 'Temporary commercialization: 10 ft setback for plots above 7 marla (5 ft up to 7 marla), road at least 20 ft wide, max 20% of properties on a road, annual fee 1.25% of commercial value (0.625% for education/health).',
  quote: 'the minimum width of a road allowable for temporary commercialization shall be twenty feet',
});
add('LUR14', 'lda-lur-2014', {
  clause: 'Rule 35', page: 20, topic: 'building line', rule_type: 'table',
  value: { row_80ft_and_above: 30, other_roads: 10 }, unit: 'ft',
  plain_english: 'In a land use reclassification scheme, building line is at least 30 ft on roads of 80 ft ROW or more, and 10 ft on other roads (or the building regulations value if greater).',
  quote: 'thirty feet along a road with right of way of eighty feet and above; and (c) ten feet along any other road.',
});
add('LUR20', 'lda-lur-2020', {
  clause: 'Conversion fee table (Gazette p.347)', page: 23, topic: 'conversion fee', rule_type: 'table',
  value: [
    { case: 'List A roads', rate: '20% of commercial value' },
    { case: 'Reclassification to commercial', rate: '20% of commercial value' },
    { case: 'Reclassification to industrial/institutional/intercity service', rate: '20% of intended land use value' },
    { case: 'Institutional/industrial to commercial', rate: '20% of commercial value' },
    { case: 'Peri-urban: agriculture to residential', rate: '20% of residential value' },
    { case: 'Peri-urban: agriculture to commercial', rate: '20% of commercial value' },
    { case: 'Permissible uses', rate: '20% of commercial value' },
  ], unit: '% of valuation table value',
  plain_english: 'Under the 2020 rules, conversion fee is 20% of the valuation-table value (of the intended use) of the total area owned for most conversions.',
  quote: '20% of the commercial value of the total area of ownership as provided in the valuation table.',
  conflict: 'Differs from LDA Land Use Rules 2014 Rule 28 (5% and 10% rates for some cases).',
  note: 'Source PDF text layer is low-quality OCR; values cross-checked visually in extracted text.',
});
add('LUR20', 'lda-lur-2020', {
  clause: 'Rule 38', page: 32, topic: 'building line', rule_type: 'table',
  value: { row_80ft_and_above: 30, other_roads: 10 }, unit: 'ft',
  plain_english: 'Building line in a reclassification scheme: not less than the building regulations value, 30 ft on roads of 80 ft ROW or more, 10 ft on other roads.',
  quote: 'thirty feet along a road with right of way of eighty feet and',
});
add('LUR20', 'lda-lur-2020', {
  clause: 'Area development project, sub-division conditions', page: 30, topic: 'area development project', rule_type: 'table',
  value: { min_plot_marla: 4, internal_road_ft: 40, front_parking_ft: 30, open_space_pct: 5, public_utilities_pct: 1 }, unit: '',
  plain_english: 'Sub-dividing an area development project: plots at least 4 marla, internal roads at least 40 ft, 30 ft parking in front, at least 5% open space and 1% public utilities.',
  quote: 'minimum 5% of the area is used for open space; (e) at least 1% of the total area is used for public utilities',
  note: 'Quote normalised from a low-quality OCR text layer (source shows "5Yo" and "lo/o" for 5% and 1%).',
});
add('LUR20', 'lda-lur-2020', {
  clause: 'Agricultural permissible uses (farm house, warehouse)', page: 13, topic: 'farm house', rule_type: 'table',
  value: { farm_house_min_kanal: 4, farm_house_coverage_pct: 30, coverage_cap_kanal: 40, warehouse_max_sqft: 10000, warehouse_min_row_ft: 50, corner_shop_max_sqft: 450 }, unit: '',
  plain_english: 'Farm house: plot at least 4 kanal, residential coverage up to 30% (capped at 30% of 40 kanal). Agricultural warehouse up to 10,000 sq ft on a road of at least 50 ft. Corner shop under 450 sq ft.',
  quote: 'Farm house on a plot of an area not less than 4 kanals and coverage of resldential building upto 30% for tota! area',
  note: 'Quote copied from a low-quality OCR text layer (typos are in the source text).',
});
const draftUses = [
  ['Corner / convenience shop', 'Not more than 450 sq ft on specified/corner plots', 30, 6, 'Not more than 450 sq. ft. on specified plots in the scheme plan'],
  ['Day-care centre / pre-school', 'Plot 10 marla to 2 kanal; max two within 250 m', 40, 7, 'two will be allowed within 250 meter radius'],
  ['Primary and junior school', 'Plot at least 1 kanal; play area min 20%; max two within 500 m', 30, 7, 'Play area facility min 20% (Open / Covered) of the plot area'],
  ['Coaching centre / academy', 'Min 4 kanal (new areas), 2 kanal (built-up); 20% open area', 40, 8, 'Open Area 20% of the plot area to be provided'],
  ['Secondary / higher secondary school', 'Min 4 kanal (new areas), 2 kanal (built-up); playground min 20%', 40, 8, 'Playground facility min 20% (open/covered)'],
  ['Dispensary', 'Not more than 5 marla', 30, 8, 'Not more than 5 Marla'],
  ['Guest house', 'Min 2 kanal (1 kanal in built-up)', 40, 9, 'Plot not less than 1 Kanal in established built-up area'],
  ['Community centre / club', 'Area 4 kanal', 40, 9, 'Area 4 Kanal'],
  ['Poly-clinic', 'Min 10 marla (built-up), 1 kanal (controlled area)', 40, 9, 'Min area 10 Marla in existing built up area'],
  ['Parking plaza', 'Min 2 kanal (plaza), 5 marla (parking lot)', 30, 10, 'Min 5 marla for parking site'],
  ['Library', 'Min 10 marla', 20, 11, 'Min 10 Marla'],
  ['Government / semi-government office', 'Min 4 kanal', 60, 11, 'Min 4 Kanal'],
  ['Hospital', 'Min 2 kanal in Lahore, 1 kanal in other districts', 50, 11, 'Min 2 Kanal in Lahore District and min 1 Kanal in other districts'],
  ['Professional office', 'Min 2 kanal; max height 48 ft', 30, 11, 'Max building height of 48 feet'],
];
for (const [use, criteria, row, page, rowQuote] of draftUses) {
  add('LUREG20', 'lda-lureg-2020-draft', {
    clause: 'Chapter II (b) Permissible Land Uses of Residential Area', page, topic: 'permissible uses in residential area', rule_type: 'text',
    applies_to: { land_use: 'residential', road_width_ft: row },
    value: { use, criteria, min_row_ft_lahore_approved_scheme: row }, unit: '',
    plain_english: `${use} in a residential area (DRAFT 2020): ${criteria}; road at least ${row} ft in approved schemes in Lahore (other districts generally 20 ft).`,
    quote: rowQuote,
    note: 'ROW applies in Lahore district; other districts 20 ft (Chapter 1, clause 2(8), PDF p.5). Table cells are split across lines in the PDF.',
    ...(use === 'Hospital' ? { conflict: 'LDA Land Use Rules 2014 Rule 4(b) require hospital plot not less than 6 kanal.' } : {}),
  });
}
add('MPR14', 'lda-mpr-2014', {
  clause: 'Rule 6', page: 4, topic: 'land use classes', rule_type: 'text',
  value: ['residential', 'commercial', 'industrial', 'institutional', 'mixed use', 'peri-urban', 'special development zone', 'agricultural', 'notified area'], unit: '',
  plain_english: 'The master plan classifies land into residential, commercial, industrial, institutional, mixed use, peri-urban, special development zone, agricultural and notified area.',
  quote: 'In the master plan, the area shall be classified into various land use classes, such as',
  note: 'Text from OCR of a scanned PDF.',
});
add('MPR14', 'lda-mpr-2014', {
  clause: 'Rule 7(1)', page: 4, topic: 'peri-urban area', rule_type: 'text', value: 20, unit: 'years planning horizon',
  plain_english: 'The peri-urban boundary is marked for urban development needs of the next twenty years.',
  quote: 'requirements of urban development for the next twenty years.',
  note: 'Text from OCR of a scanned PDF.',
});
add('MPR14', 'lda-mpr-2014', {
  clause: 'Rule 11(1),(3)', page: 7, topic: 'appeal period', rule_type: 'text', value: { file_within_days: 30, decided_within_days: 60 }, unit: 'days',
  plain_english: 'An appeal against action under these rules is filed with Government within 30 days and decided within 60 days.',
  quote: 'Any person aggrieved by an action taken under these rules, may, within thirty days, file an appeal before the Government.',
  note: 'Text from OCR of a scanned PDF.',
});

// ---------------------------------------------------------------- Punjab Local Governments Land Use Plan Rules 2020 (OCR)
const OCRN = 'Text from OCR of a scanned PDF (average confidence ~82%).';
add('PLG20', 'punjab-plg-lup-2020', {
  clause: 'Rule 2(1)(l)', page: 3, topic: 'commercial corridor', rule_type: 'min', value: 60, unit: 'ft ROW',
  applies_to: { land_use: 'commercial' },
  plain_english: 'A commercial corridor is a road (or segment) with at least 60 ft right of way designated as commercial.',
  quote: 'a road or a segment of a road, with not less than sixty feet right of way', note: OCRN,
});
add('PLG20', 'punjab-plg-lup-2020', {
  clause: 'Rule 2(1)(o)', page: 3, topic: 'condominium complex', rule_type: 'max', value: 20, unit: '% of floor area commercial',
  applies_to: { land_use: 'mixed_use' },
  plain_english: 'A condominium complex is a multi-storey mixed-use residential building with at most 20% floor area for commercial use.',
  quote: 'having residential apartments with maximum 20% floor area for commercial use', note: OCRN,
});
add('PLG20', 'punjab-plg-lup-2020', {
  clause: 'Rule 2(1)(cc)', page: 4, topic: 'industrial corridor', rule_type: 'min', value: 60, unit: 'ft ROW',
  applies_to: { land_use: 'industrial' },
  plain_english: 'An industrial corridor is a road (or segment) with at least 60 ft right of way classified as industrial.',
  quote: 'road, with not less than sixty feet right of way and has been classified or reclassified as such', note: OCRN,
});
add('PLG20', 'punjab-plg-lup-2020', {
  clause: 'Residential permitted uses (xvi),(xvii)', page: 8, topic: 'corner shop and home office', rule_type: 'max',
  value: { corner_shop_sqft: 144, professional_office_pct_floor_area: 25 }, unit: '',
  applies_to: { land_use: 'residential' },
  plain_english: 'In residential areas under local governments: a corner shop up to 144 sq ft on the ground floor, and a professional office up to 25% of floor area.',
  quote: 'small size corner or neighborhood shop, up to maximum of 144 square feet, on the ground floor', note: OCRN,
  conflict: 'DRAFT LDA Land Use Regulations 2020 allow corner/convenience shop up to 450 sq ft (Lahore). Different jurisdictions.',
});
add('PLG20', 'punjab-plg-lup-2020', {
  clause: 'Residential permissible uses (iii),(v)', page: 9, topic: 'marriage hall / theatre', rule_type: 'min', value: 4, unit: 'kanal',
  applies_to: { land_use: 'residential', plot_size_min_marla: 4 * K },
  plain_english: 'Marriage/banquet halls and theatres/auditoriums/exhibition halls need a plot of at least 4 kanal.',
  quote: 'marriage or banquet hall with a minimum plot size of four kanal', note: OCRN,
});
add('PLG20', 'punjab-plg-lup-2020', {
  clause: 'Site development zone structure plan', page: 21, topic: 'planning horizon', rule_type: 'text', value: 8, unit: 'years',
  plain_english: 'The site development zone boundary is based on growth trend, population growth rate and development needs for the next eight years.',
  quote: 'requirements of urban, rural and industrial development for the next eight years', note: OCRN,
  conflict: 'LDA Master Plan Rules 2014 use a twenty-year horizon for the peri-urban area.',
});
add('PLG20', 'punjab-plg-lup-2020', {
  clause: 'Rule 50(1)', page: 29, topic: 'conversion fee', rule_type: 'table',
  value: [
    { case: 'Residential/industrial/agriculture on List A road to commercial', rate: '10% of commercial value' },
    { case: 'Industrial to residential', rate: '5% of residential value' },
    { case: 'Agriculture (site development zone) to residential', rate: '2% of agricultural value' },
    { case: 'Agriculture (site development zone) to industrial', rate: '5% of agricultural value' },
    { case: 'Any use to educational or healthcare', rate: '10% of existing value' },
    { case: 'Any use to recreational park', rate: '2% of existing value' },
  ], unit: '% of valuation table value (or 12-month average sale price)',
  plain_english: 'Local government conversion fees: 10% for commercial on List A roads, 5% industrial to residential, 2% agriculture to residential, 5% agriculture to industrial, 10% to education/health, 2% to a park.',
  quote: 'shall be ten percent of the commercial value of the land', note: OCRN + ' Table continues on PDF page 30.',
  conflict: 'LDA (Lahore) rates are higher: 20% under LDA Land Use Rules 2020; 5-20% under 2014 rules.',
});
add('PLG20', 'punjab-plg-lup-2020', {
  clause: 'Rule 57', page: 32, topic: 'building line', rule_type: 'table', value: { row_80ft_and_above: 30, other_roads: 10 }, unit: 'ft',
  plain_english: 'Building line in a reclassification scheme: not less than the bye-law value, 30 ft on roads of 80 ft ROW or more, 10 ft on other roads.',
  quote: 'thirty feet along a road with right of way of eighty feet and above', note: OCRN,
});

// ---------------------------------------------------------------- housing schemes (non-table requirements)
add('PHS22', 'punjab-phs-2022', {
  clause: 'Rule 10(1)(b)(viii)', page: 14, topic: 'low income housing', rule_type: 'min', value: 20, unit: '% of residential area',
  applies_to: { land_use: 'housing_scheme', plot_size_min_marla: 40 * K },
  plain_english: 'At least 20% of residential area must be apartments or small plots (3-5 marla), except farm, apartment and under-40-kanal schemes.',
  quote: 'Minimum 20% of total residential area shall be provided for apartments or small plots (3Marla-5Marla) or combination of both',
  conflict: 'LDA PHS Rules 2014 10(1)(b)(viii) use 20% of plots (10% 3-5 marla plots + 10% flats) instead of 20% of residential area.',
});
add('PHS22', 'punjab-phs-2022', {
  clause: 'Rule 10(1)(b)(xi)', page: 15, topic: 'tree plantation', rule_type: 'min', value: 10, unit: 'trees per kanal of gross area',
  applies_to: { land_use: 'housing_scheme' },
  plain_english: 'Plant at least 10 native trees (preferably fruit, 3 ft min height) per kanal of gross scheme area.',
  quote: 'the sponsor shall plant at least ten trees per kanal of gross area of housing scheme',
});
add('PHS22', 'punjab-phs-2022', {
  clause: 'Rule 10(1)(b)(xii),(xiv)', page: 15, topic: 'footpath and commercial parking', rule_type: 'min', value: { footpath_ft_on_60ft_plus_roads: 4, commercial_front_parking_ft: 30 }, unit: 'ft',
  applies_to: { land_use: 'housing_scheme' },
  plain_english: '4 ft footpaths on both sides of roads of 60 ft ROW and above; a 30 ft parking strip in front of commercial areas.',
  quote: 'minimum four feet wide foot-path in road having right of way of sixty feet and above shall be provided on both sides of road',
});
add('PHS22', 'punjab-phs-2022', {
  clause: 'Rule 13(d)', page: 16, topic: 'service road', rule_type: 'text', value: 'Service roads on both sides of roads above 80 ft ROW', unit: '',
  applies_to: { land_use: 'housing_scheme', road_width_ft: 80.01 },
  plain_english: 'Roads with more than 80 ft ROW need a service road on both sides.',
  quote: 'ensure that service road is provided on both sides of a road with more than 80 feet right of way',
});
add('PHS22', 'punjab-phs-2022', {
  clause: 'Rule 9 (e)', page: 11, topic: 'corner chamfer', rule_type: 'table', value: { upto_1_kanal_ft: '5 x 5', above_1_kanal_ft: '10 x 10' }, unit: 'ft',
  applies_to: { land_use: 'housing_scheme' },
  plain_english: 'Corner plots are chamfered 5 x 5 ft up to 1 kanal and 10 x 10 ft above 1 kanal.',
  quote: 'chamfering of a corner plot up to one kanal by 5x5 feet and above one kanal by 10x10 feet',
});
add('PHS22', 'punjab-phs-2022', {
  clause: 'Rule 21(e)', page: 18, topic: 'mortgage', rule_type: 'min', value: 20, unit: '% of saleable area',
  applies_to: { land_use: 'housing_scheme' },
  plain_english: 'The sponsor mortgages 20% of saleable area (10% of saleable plots in farm housing) to the local government as security for development works.',
  quote: 'to the extent of twenty percent saleable area of the housing scheme or 10% of the saleable plots in case of farm housing scheme',
});
add('PHS22', 'punjab-phs-2022', {
  clause: 'Rule 24', page: 19, topic: 'approval fee', rule_type: 'table', value: { scheme_rs_per_kanal: 1000, water_sewer_design_rs_per_kanal: 500, roads_design_rs_per_kanal: 500 }, unit: 'Rs per kanal',
  applies_to: { land_use: 'housing_scheme' },
  plain_english: 'Fees: Rs 1,000/kanal for scheme approval, Rs 500/kanal for water/sewer/drainage design, Rs 500/kanal for roads design.',
  quote: 'approval of a housing scheme at the rate of rupees one thousand per kanal for the total housing scheme area',
});
add('PHS22', 'punjab-phs-2022', {
  clause: 'Rule 7 (b)', page: 8, topic: 'access road', rule_type: 'min', value: 40, unit: 'ft',
  applies_to: { land_use: 'housing_scheme' },
  plain_english: 'A housing scheme site must be on an access road at least 40 ft wide.',
  quote: 'the site falls on access road having minimum width of 40 feet',
});
add('PHS22', 'punjab-phs-2022', {
  clause: 'Rule 29 (development period)', page: 22, topic: 'development period', rule_type: 'table', value: [
    { area: 'up to 100 kanal', years: 2 }, { area: '100 to 300 kanal', years: 3 }, { area: 'above 300 kanal', years: 5 },
  ], unit: 'years', applies_to: { land_use: 'housing_scheme' },
  plain_english: 'Development must be completed in 2 years (up to 100 kanal), 3 years (100-300 kanal) or 5 years (above 300 kanal).',
  quote: 'two years, in case of housing scheme of an area up to hundred kanal',
});
add('PHS14', 'lda-phs-2014', {
  clause: 'Rule 10(1)(b)(viii)', page: 11, topic: 'low income housing', rule_type: 'table', value: { plots_3_to_5_marla_pct: 10, low_cost_flats_pct: 10 }, unit: '% of plots',
  applies_to: { land_use: 'housing_scheme' },
  plain_english: '20% of plots for low income group: 10% as 3-5 marla plots and 10% as low-cost flats (not for farm housing or sub-division under 40 kanal).',
  quote: '10 % of the plots in a housing scheme shall be allocated for three to five marla plots',
  conflict: 'Punjab PHS Rules 2022 use 20% of residential area instead.',
});
add('PHS14', 'lda-phs-2014', {
  clause: 'Rule 10(1)(b)(ix)', page: 11, topic: 'commercial parking', rule_type: 'min', value: 30, unit: 'ft depth',
  applies_to: { land_use: 'housing_scheme' },
  plain_english: 'A parking strip at least 30 ft deep along roads in front of commercial blocks.',
  quote: 'the parking space of minimum 30 feet in depth shall be provided along the roads for commercial blocks or area.',
});

fs.writeFileSync(new URL('../src/data/rules.json', import.meta.url), JSON.stringify(rules, null, 2));
const byDoc = {};
for (const r of rules) byDoc[r.document] = (byDoc[r.document] || 0) + 1;
console.log('rules:', rules.length);
console.log(byDoc);
