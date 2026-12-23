// Web Mercator, world files and the drawing list for map posters. Pure functions.
import type { Feature, LngLat } from './geo';
const R = 6378137;
export const mercator = ([lon, lat]: LngLat): [number, number] => [(R * lon * Math.PI) / 180, R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))];
export const unmercator = ([x, y]: [number, number]): LngLat => [((x / R) * 180) / Math.PI, ((2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * 180) / Math.PI];
/** The six lines that place a picture on the map: cell width, two turns, minus cell height, and the centre of the top left cell. */
export const worldFile = ([x0, y0, x1, y1]: [number, number, number, number], w: number, h: number) => { const a = (x1 - x0) / w, b = (y1 - y0) / h; return `${[a, 0, 0, -b, x0 + a / 2, y1 - b / 2].join('\n')}\n`; };
export const WEB_MERCATOR = 'PROJCS["WGS 84 / Pseudo-Mercator",GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433]],PROJECTION["Mercator_1SP"],PARAMETER["central_meridian",0],PARAMETER["scale_factor",1],PARAMETER["false_easting",0],PARAMETER["false_northing",0],UNIT["metre",1],AXIS["Easting",EAST],AXIS["Northing",NORTH],AUTHORITY["EPSG","3857"]]';

export interface Scheme { name: string; page: string; water: string; green: string; road: string }
/** The first four schemes are those of Map Poster Creator by Vadim Apenko (MIT licence). "Coffee" is the example from its guide. */
export const SCHEMES: Scheme[] = [
  { name: 'White', page: '#ffffff', water: '#bdddff', green: '#d4ffe1', road: '#000000' }, { name: 'Black', page: '#000000', water: '#383d52', green: '#354038', road: '#ffffff' },
  { name: 'Red', page: '#661f1f', water: '#754444', green: '#b36969', road: '#ffffff' }, { name: 'Coral', page: '#ab332e', water: '#ffffff', green: '#b36969', road: '#ffffff' },
  { name: 'Coffee', page: '#433633', water: '#5c5552', green: '#8f857d', road: '#decbb7' }, { name: 'FPro', page: '#0f0f11', water: '#2a2a30', green: '#24332b', road: '#f25c54' },
];
const WIDTH: Record<string, number> = { motorway: 4.2, trunk: 3.6, primary: 2.9, secondary: 2.2, tertiary: 1.6, unclassified: 0.9, residential: 0.7, living_street: 0.7, service: 0.4 };
export const roadWidth = (kind: string) => WIDTH[kind.replace(/_link$/, '')] ?? 0.4;
/** Grows a box around its centre until it has the shape width : height on the map. The width of the picked area is kept inside. */
export function fitBox(b: [number, number, number, number], ratio: number): [number, number, number, number] {
  let [x0, y0] = mercator([b[0], b[1]]), [x1, y1] = mercator([b[2], b[3]]); const w = x1 - x0, h = y1 - y0, W = Math.max(w, h * ratio), H = W / ratio, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  x0 = cx - W / 2; x1 = cx + W / 2; y0 = cy - H / 2; y1 = cy + H / 2; const a = unmercator([x0, y0]), c = unmercator([x1, y1]); return [a[0], a[1], c[0], c[1]];
}
export interface Shape { d: string; kind: 'water' | 'green' | 'road'; width: number }
/** SVG paths for a drawing `w` units wide over the box. Lines are grouped by width, so the drawing stays small. */
export function posterShapes(layers: { water: Feature[]; green: Feature[]; road: Feature[] }, box: [number, number, number, number], w: number, h: number, scale = 1): Shape[] {
  const [x0, y0] = mercator([box[0], box[1]]), [x1, y1] = mercator([box[2], box[3]]), at = (p: LngLat) => { const [x, y] = mercator(p); return `${(((x - x0) / (x1 - x0)) * w).toFixed(1)} ${(((y1 - y) / (y1 - y0)) * h).toFixed(1)}`; }, path = (pts: LngLat[], shut: boolean) => `M${pts.map(at).join('L')}${shut ? 'Z' : ''}`;
  const fill = (f: Feature[]) => f.filter((x) => x.type === 'Polygon').map((x) => (x.coords as LngLat[][]).map((r) => path(r, true)).join('')).join(''), lines = (f: Feature[], width: (x: Feature) => number) => { const g = new Map<number, string[]>(); for (const x of f) if (x.type === 'LineString') { const k = width(x); g.set(k, [...(g.get(k) ?? []), path(x.coords as LngLat[], false)]); } return [...g].sort((a, b) => a[0] - b[0]); };
  const out: Shape[] = [{ d: fill(layers.green), kind: 'green', width: 0 }, { d: fill(layers.water), kind: 'water', width: 0 }];
  for (const [k, d] of lines(layers.water, (x) => ({ river: 5, canal: 2.6 })[String(x.props.waterway)] ?? 0.9)) out.push({ d: d.join(''), kind: 'water', width: k * scale });
  for (const [k, d] of lines(layers.road, (x) => roadWidth(String(x.props.highway ?? '')))) out.push({ d: d.join(''), kind: 'road', width: k * scale });
  return out.filter((s) => s.d);
}
