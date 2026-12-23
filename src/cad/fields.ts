// The settings on the Design tab. Names, order and words only: the CAD engine checks the values and knows what to do with an empty one.
import type { Design } from '../engine/cad';

export type Group = 'land' | 'road' | 'amen' | 'fin';
export interface Field { group: Group; key: string; label: string; unit?: string; min?: number; max?: number; /** Only for these patterns. */ only?: string[] }
export const LAND: (Field & { rule: 'park' | 'graveyard' | 'commercial' | 'public_min' })[] = [{ group: 'land', key: 'park', label: 'Open space', unit: '%', max: 60, rule: 'park' }, { group: 'land', key: 'graveyard', label: 'Graveyard', unit: '%', max: 20, rule: 'graveyard' }, { group: 'land', key: 'commercial', label: 'Commercial', unit: '%', max: 40, rule: 'commercial' }, { group: 'land', key: 'public', label: 'Public buildings', unit: '%', max: 40, rule: 'public_min' }];
export const ROAD: Field[] = [{ group: 'road', key: 'major', label: 'Main road', unit: 'ft', min: 20, max: 300 }, { group: 'road', key: 'collector', label: 'Collector', unit: 'ft', min: 20, max: 200 }, { group: 'road', key: 'local', label: 'Street', unit: 'ft', min: 12, max: 100 }, { group: 'road', key: 'block_len', label: 'Longest block', unit: 'ft', min: 200, max: 3000 }, { group: 'road', key: 'rotate', label: 'Turn the streets', unit: 'degrees', min: -180, max: 180, only: ['grid', 'organic', 'spine', 'culdesac'] }, { group: 'road', key: 'curve', label: 'Street curve', unit: 'ft', max: 150, only: ['organic'] }, { group: 'road', key: 'comm_depth', label: 'Shop depth', unit: 'ft', min: 20, max: 200 }, { group: 'road', key: 'parking', label: 'Shop parking depth', unit: 'ft', max: 80 }];
export const AMEN: Field[] = [{ group: 'amen', key: 'mosques', label: 'Mosques', max: 60 }, { group: 'amen', key: 'schools', label: 'Schools', max: 60 }, { group: 'amen', key: 'clinics', label: 'Clinics', max: 60 }, { group: 'amen', key: 'community', label: 'Community centres', max: 60 }];
export const MONEY: Field[] = [{ group: 'fin', key: 'land_per_kanal', label: 'Land price', unit: 'Rs/kanal', max: 1e10 }, { group: 'fin', key: 'price_pct', label: 'Change all plot prices', unit: '%', min: -90, max: 900 }, { group: 'fin', key: 'cost_pct', label: 'Change all building costs', unit: '%', min: -90, max: 900 }];
export const PATTERNS = [['spine', 'Spine'], ['grid', 'Grid'], ['loop', 'Loop'], ['radial', 'Radial'], ['culdesac', 'Cul-de-sac'], ['organic', 'Organic'], ['hierarchy', 'Hierarchy']] as const;
export const SIDES = ['north', 'south', 'east', 'west'] as const;
export const SHOPS = [{ value: '', label: 'Engine decides' }, { value: 'both', label: 'Main road and small markets' }, { value: 'clusters', label: 'Small markets' }, { value: 'roads', label: 'Along the main road' }, { value: 'corners', label: 'At corners' }];
export const PARKS = [{ value: '', label: 'Engine decides' }, { value: 'central', label: 'One central park' }, { value: 'several', label: 'Several bigger parks' }, { value: 'pocket', label: 'Many small parks' }];
export const TO = [['commercial', 'Shop'], ['park', 'Park'], ['mosque', 'Mosque'], ['school', 'School'], ['clinic', 'Clinic'], ['community', 'Community centre'], ['utility', 'Utility site']] as const;
export const LINES = [['nala', 'Drain or nala'], ['ht', 'Power line'], ['gas', 'Gas line'], ['road', 'Road widening']] as const;
export const FILES: [string, [string, string, string][]][] = [
  ['Drawings', [['dxf', 'DXF', 'Opens in AutoCAD and other CAD programs'], ['pdf', 'A1 sheet', 'PDF plan with title block and tables'], ['png', 'Picture', 'The sheet as a PNG']]],
  ['Tables', [['xlsx', 'Plot list, Excel', 'Every plot with size, price and remarks'], ['csv', 'Plot list, CSV', 'The same list as plain text'], ['schedule', 'Plot schedule', 'The list as a PDF'], ['finance', 'Money sheet, Excel', 'Cost, sales and cash flow. Typical prices, verify']]],
  ['Maps', [['kml', 'KML', 'For Google Earth'], ['kmz', 'KMZ', 'For Google Earth, one small file'], ['shp', 'Shapefile', 'For GIS programs'], ['geojson', 'GeoJSON', 'For web maps']]],
  ['Documents', [['report', 'Planning report', 'PDF with areas and checks'], ['location', 'Location plan', 'PDF'], ['mortgage', 'Mortgage plan', 'PDF of the plots kept as security'], ['approval', 'Approval pack', 'Steps, fees and forms, from the CAD project. Check them with LDA'], ['brochure', 'Brochure', 'PDF for buyers. Get approval before you publish it']]],
];
/** Takes out what was left empty and turns typed numbers into numbers. */
export function clean(d: Design): Design {
  const f = (v: unknown): unknown => { if (v === '' || v === null || v === undefined) return undefined; if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v); if (Array.isArray(v)) { const a = v.map(f); return a.some((x) => x === undefined) ? undefined : a; } if (typeof v === 'object') { const e = Object.entries(v as object).flatMap(([k, x]) => { const y = f(x); return y === undefined ? [] : [[k, y]]; }); return e.length ? Object.fromEntries(e) : undefined; } return v; };
  return (f(d) as Design | undefined) ?? {};
}
