// Map layer operations for the GIS engine: buffer, clip, dissolve, grid, nearest, count, WKT, classes. Pure functions.
// Polygon overlay and buffers use Turf (MIT). The list of operations follows giscraft by Sandra Schipal (MIT); the code here is FPro's own.
import { buffer as tBuffer } from '@turf/buffer';
import { union as tUnion } from '@turf/union';
import { intersect as tIntersect } from '@turf/intersect';
import { difference as tDifference } from '@turf/difference';
import { bbox, haversine, project, type Feature, type LngLat } from './geo';

type Poly = GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>;
const shut = (r: LngLat[]) => (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ? [...r, r[0]] : r);
const open = (r: LngLat[]) => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r);
const toTurf = (f: Feature): GeoJSON.Feature => ({ type: 'Feature', properties: {}, geometry: f.type === 'Point' ? { type: 'Point', coordinates: (f.coords as LngLat[])[0] } : f.type === 'LineString' ? { type: 'LineString', coordinates: f.coords as LngLat[] } : { type: 'Polygon', coordinates: (f.coords as LngLat[][]).map(shut) } });
const fromTurf = (g: GeoJSON.Feature | null | undefined, name: string, props: Feature['props']): Feature[] => { if (!g?.geometry) return []; const q = g.geometry, parts = q.type === 'Polygon' ? [q.coordinates] : q.type === 'MultiPolygon' ? q.coordinates : []; return parts.map((p) => ({ name, type: 'Polygon', coords: p.map((r) => open(r as LngLat[])), props: { ...props } })); };
const polys = (f: Feature[]) => f.filter((x) => x.type === 'Polygon');
/** Joins areas two by two, which stays fast with many shapes. */
function join(list: Poly[]): Poly | null { let a = list; while (a.length > 1) { const b: Poly[] = []; for (let i = 0; i < a.length; i += 2) b.push(a[i + 1] ? ((tUnion({ type: 'FeatureCollection', features: [a[i], a[i + 1]] }) as Poly) ?? a[i]) : a[i]); a = b; } return a[0] ?? null; }

export function buffer(feats: Feature[], metres: number, merge = false): Feature[] {
  if (!metres) throw new Error('Enter a distance other than 0.'); if (metres < 0 && feats.some((f) => f.type !== 'Polygon')) throw new Error('Only areas can be shrunk. Use a distance above 0 for points and lines.');
  const all = feats.map((f) => ({ f, b: tBuffer(toTurf(f), metres, { units: 'meters', steps: 16 }) as Poly | undefined })).filter((x) => x.b);
  if (merge) return fromTurf(join(all.map((x) => x.b!)), `Within ${metres} m`, { distance_m: metres }); return all.flatMap(({ f, b }) => fromTurf(b, f.name, { ...f.props, distance_m: metres }));
}
export const inRings = (p: LngLat, rings: LngLat[][]) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** Keeps the part of each feature inside the mask, or outside it with `invert`. */
export function clip(feats: Feature[], mask: Feature[], invert = false): Feature[] {
  const m = polys(mask); if (!m.length) throw new Error('The cutting layer has no areas.');
  const one = join(m.map((f) => toTurf(f) as Poly))!, areas = fromTurf(one, '', {}).map((f) => f.coords as LngLat[][]), within = (p: LngLat) => areas.some((r) => inRings(p, r)), edges = areas.flatMap((a) => a.flatMap((r) => r.map((p, i): [LngLat, LngLat] => [p, r[(i + 1) % r.length]])));
  return feats.flatMap((f): Feature[] => {
    if (f.type === 'Point') return within((f.coords as LngLat[])[0]) !== invert ? [f] : [];
    if (f.type === 'Polygon') { const a = toTurf(f) as Poly, fc = { type: 'FeatureCollection' as const, features: [a, one] }; return fromTurf(invert ? tDifference(fc) : tIntersect(fc), f.name, f.props); }
    const out: Feature[] = []; let run: LngLat[] = []; const end = () => { if (run.length > 1) out.push({ ...f, coords: run }); run = []; }, pts = f.coords as LngLat[];
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], dx = b[0] - a[0], dy = b[1] - a[1], ts = [0, 1];
      for (const [p, q] of edges) { const ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (!den) continue; const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / den, u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / den; if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t); }
      ts.sort((x, y) => x - y);
      for (let k = 1; k < ts.length; k++) { if (ts[k] - ts[k - 1] < 1e-12) continue; const at = (t: number): LngLat => [a[0] + dx * t, a[1] + dy * t]; if (within(at((ts[k] + ts[k - 1]) / 2)) !== invert) { if (!run.length) run.push(at(ts[k - 1])); run.push(at(ts[k])); } else end(); }
    }
    end(); return out;
  });
}
/** Merges areas into one, or one for each value of a field. */
export function dissolve(feats: Feature[], field = ''): Feature[] {
  const groups = new Map<string, Feature[]>(); for (const f of polys(feats)) { const k = field ? String(f.props[field] ?? 'No value') : 'All areas'; groups.set(k, [...(groups.get(k) ?? []), f]); }
  if (!groups.size) throw new Error('This layer has no areas to merge.');
  return [...groups].flatMap(([k, g]) => fromTurf(join(g.map((f) => toTurf(f) as Poly)), k, { ...(field ? { [field]: k } : {}), merged: g.length }));
}
/** Square or hexagon cells over a box. `metres` is the side of a square, or the distance between two flat sides of a hexagon. */
export function grid([w, s, e, n]: [number, number, number, number], metres: number, hex = false): Feature[] {
  const lat = (s + n) / 2, dy = metres / 111320, dx = metres / (111320 * Math.cos((lat * Math.PI) / 180)); if (!(metres > 0)) throw new Error('Enter a cell size above 0.');
  if (((e - w) / dx) * ((n - s) / dy) > 10000) throw new Error('This makes more than 10,000 cells. Use larger cells.');
  const out: Feature[] = [], add = (ring: LngLat[]) => out.push({ name: `Cell ${out.length + 1}`, type: 'Polygon', coords: [ring], props: { cell: out.length + 1 } });
  if (!hex) for (let y = s; y < n - 1e-12; y += dy) for (let x = w; x < e - 1e-12; x += dx) add([[x, y], [x + dx, y], [x + dx, y + dy], [x, y + dy]]);
  else { const R = dy / Math.sqrt(3), Rx = dx / Math.sqrt(3); let row = 0; for (let y = s; y < n + R; y += 1.5 * R, row++) for (let x = w + (row % 2 ? dx / 2 : 0); x < e + dx / 2; x += dx) add([0, 1, 2, 3, 4, 5].map((i): LngLat => { const a = Math.PI / 6 + (i * Math.PI) / 3; return [x + Rx * Math.cos(a), y + R * Math.sin(a)]; })); }
  return out;
}
export const centre = (f: Feature): LngLat => { if (f.type === 'Point') return (f.coords as LngLat[])[0]; const b = bbox([f]); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
/** A line from each feature to the closest place on the other layer, with the straight distance. */
export function nearest(from: Feature[], to: Feature[]): Feature[] {
  if (!to.length) throw new Error('The other layer is empty.'); const segs = to.flatMap((f) => (f.type === 'Point' ? [(f.coords as LngLat[])[0]].map((p) => [f, p, p] as const) : (f.type === 'Polygon' ? (f.coords as LngLat[][]).map(shut) : [f.coords as LngLat[]]).flatMap((r) => r.slice(1).map((p, i) => [f, r[i], p] as const))));
  if (from.length * segs.length > 2e7) throw new Error('These layers are too large to compare. Cut them to a smaller area first.');
  return from.map((f) => {
    const c = centre(f); let best = Infinity, hit: LngLat = c, who = to[0];
    for (const [g, a, b] of segs) { const [ax, ay] = project(a, c[1], c[0]), [bx, by] = project(b, c[1], c[0]), L = (bx - ax) ** 2 + (by - ay) ** 2, t = L ? Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / L)) : 0, d = Math.hypot(ax + t * (bx - ax), ay + t * (by - ay)); if (d < best) { best = d; who = g; hit = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; } }
    return { name: `${f.name} to ${who.name}`, type: 'LineString', coords: [c, hit], props: { from: f.name, to: who.name, distance_m: Math.round(haversine(c, hit) * 10) / 10 } };
  });
}
/** Counts the features of one layer whose centre lies inside each area. */
export function countInside(areas: Feature[], feats: Feature[]): Feature[] {
  const a = polys(areas), pts = feats.map(centre); if (!a.length) throw new Error('The first layer has no areas to count in.');
  return a.map((f) => { const b = bbox([f]); return { ...f, props: { ...f.props, count: pts.filter((p) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3] && inRings(p, f.coords as LngLat[][])).length } }; });
}
/** Reads POINT, LINESTRING, POLYGON and their MULTI forms, longitude first. */
export function parseWKT(text: string): Feature[] {
  const out = [...text.toUpperCase().matchAll(/(MULTI)?(POINT|LINESTRING|POLYGON)\s*(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))/g)].flatMap(([, multi, kind, body]) => {
    const list = (s: string): LngLat[] => s.replace(/[()]/g, '').split(',').map((p) => { const v = p.trim().split(/\s+/).map(Number); if (v.length < 2 || !v.every(Number.isFinite) || Math.abs(v[0]) > 180 || Math.abs(v[1]) > 90) throw new Error(`"${p.trim()}" is not a longitude and latitude in degrees.`); return [v[0], v[1]]; }), mk = (type: Feature['type'], coords: Feature['coords'], i: number): Feature => ({ name: `${kind[0]}${kind.slice(1).toLowerCase()} ${i + 1}`, type, coords, props: {} });
    if (kind === 'POINT') return list(body).map((p, i) => mk('Point', [p], i));
    const rings = body.match(/\([^()]*\)/g) ?? []; if (kind === 'LINESTRING') return rings.map((r, i) => mk('LineString', list(r), i));
    return (multi ? body.match(/\(\s*\([^()]*\)(?:\s*,\s*\([^()]*\))*\s*\)/g) ?? [] : [body]).map((p, i) => mk('Polygon', (p.match(/\([^()]*\)/g) ?? []).map((r) => open(list(r))), i));
  });
  if (!out.length) throw new Error('No POINT, LINESTRING or POLYGON was found in this text.'); return out;
}
export function circle(c: LngLat, metres: number): Feature { return { ...buffer([{ name: 'Circle', type: 'Point', coords: [c], props: {} }], metres)[0], name: `${metres} m circle` }; }
/** Upper limits of `n` classes: equal steps, or the same number of features in each. Whole numbers get whole limits. */
export function breaks(values: number[], n: number, how: 'equal' | 'quantile' | 'natural', nat?: (v: number[], n: number) => number[]): number[] {
  if (how === 'natural' && nat) return nat(values, n);
  const v = values.filter(Number.isFinite).sort((a, b) => a - b); if (!v.length) return []; const lo = v[0], hi = v[v.length - 1], whole = v.every(Number.isInteger);
  const cut = Array.from({ length: n }, (_, i) => (how === 'equal' ? lo + ((hi - lo) * (i + 1)) / n : v[Math.min(v.length - 1, Math.ceil(((i + 1) * v.length) / n) - 1)])).map((c) => (whole ? Math.floor(c + 1e-9) : c)); return [...new Set(cut)];
}

/** One point in the middle of each feature. */
export const middles = (feats: Feature[]): Feature[] => feats.map((f) => ({ ...f, type: 'Point', coords: [centre(f)] }));
/** The smallest shape without dents around every point of the layer (Andrew's monotone chain). */
export function hull(feats: Feature[]): Feature[] {
  const p = feats.flatMap((f) => (f.type === 'Polygon' ? (f.coords as LngLat[][]).flat() : (f.coords as LngLat[]))).sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: LngLat, a: LngLat, b: LngLat) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (q: LngLat[]) => { const h: LngLat[] = []; for (const x of q) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], x) <= 0) h.pop(); h.push(x); } return h.slice(0, -1); }, ring = [...half(p), ...half([...p].reverse())];
  if (ring.length < 3) throw new Error('At least three points that are not in one line are needed.'); return [{ name: 'Outline', type: 'Polygon', coords: [ring], props: { features: feats.length } }];
}
/** Keeps features whose field passes a test. Text is compared without upper and lower case. */
export function pick(feats: Feature[], field: string, test: 'is' | 'has' | 'above' | 'below', value: string): Feature[] {
  const t = value.trim().toLowerCase(), n = Number(value); if ((test === 'above' || test === 'below') && (!t || !Number.isFinite(n))) throw new Error('Enter a number to compare with.');
  return feats.filter((f) => { const v = field === 'name' ? f.name : f.props[field]; if (v === undefined || v === '') return false; const s = String(v).toLowerCase(); return test === 'is' ? s === t || (t !== '' && Number(v) === n) : test === 'has' ? s.includes(t) : test === 'above' ? Number(v) > n : Number(v) < n; });
}
