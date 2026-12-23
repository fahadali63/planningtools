// More map layer operations for FPro GIS: overlay, selection by place, joins, field calculator, measuring, shapes, routes. Pure functions.
import { intersect as tIntersect } from '@turf/intersect';
import { bbox, featureArea, featureLength, haversine, project, toUTM, utmZone, type Feature, type LngLat } from './geo';
import { centre, inRings } from './gisOps';
import { compile } from './expr';
import { rng } from './landcover';

type Poly = GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>;
const shut = (r: LngLat[]) => [...r, r[0]], open = (r: LngLat[]) => r.slice(0, -1);
const rings = (f: Feature) => f.coords as LngLat[][], line = (f: Feature) => f.coords as LngLat[];
const turf = (f: Feature): Poly => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: rings(f).map(shut) } });
const polys = (f: Feature[]) => f.filter((x) => x.type === 'Polygon');
const touch = (a: number[], b: number[]) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
export const fields = (f: Feature[]) => [...new Set(f.flatMap((x) => Object.keys(x.props)))];

/** Every overlap of two area layers, with the fields of both. Fields that share a name get "_2". */
export function overlay(a: Feature[], b: Feature[]): Feature[] {
  const A = polys(a), B = polys(b).map((f) => ({ f, box: bbox([f]), t: turf(f) })); if (!A.length || !B.length) throw new Error('Both layers need areas.');
  return A.flatMap((f) => { const box = bbox([f]), t = turf(f); return B.filter((q) => touch(box, q.box)).flatMap((q) => {
    const g = tIntersect({ type: 'FeatureCollection', features: [t, q.t] })?.geometry; if (!g) return []; const props: Feature['props'] = { ...f.props }; for (const [k, v] of Object.entries(q.f.props)) props[k in props ? `${k}_2` : k] = v;
    return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((p): Feature => ({ name: `${f.name} / ${q.f.name}`, type: 'Polygon', coords: p.map((r) => open(r as LngLat[])), props })).filter((x) => featureArea(x) > 0.01);
  }); });
}

const segs = (f: Feature): [LngLat, LngLat][] => (f.type === 'Point' ? [[line(f)[0], line(f)[0]]] : (f.type === 'Polygon' ? rings(f).map(shut) : [line(f)]).flatMap((r) => r.slice(1).map((p, i): [LngLat, LngLat] => [r[i], p])));
const side = (a: LngLat, b: LngLat, c: LngLat) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
const on = (a: LngLat, b: LngLat, p: LngLat) => Math.min(a[0], b[0]) <= p[0] && p[0] <= Math.max(a[0], b[0]) && Math.min(a[1], b[1]) <= p[1] && p[1] <= Math.max(a[1], b[1]);
const cross = ([a, b]: [LngLat, LngLat], [c, d]: [LngLat, LngLat]) => { const p = side(a, b, c), q = side(a, b, d), r = side(c, d, a), s = side(c, d, b); return (p !== q && r !== s) || (!p && on(a, b, c)) || (!q && on(a, b, d)) || (!r && on(c, d, a)) || (!s && on(c, d, b)); };
const first = (f: Feature): LngLat => (f.type === 'Polygon' ? rings(f)[0][0] : line(f)[0]);
/** True when two features share any point. */
export function meets(a: Feature, b: Feature): boolean {
  if (!touch(bbox([a]), bbox([b]))) return false; if (b.type === 'Polygon' && inRings(first(a), rings(b))) return true; if (a.type === 'Polygon' && inRings(first(b), rings(a))) return true;
  const B = segs(b); return segs(a).some((s) => B.some((t) => cross(s, t)));
}
/** Shortest distance between two features in metres, 0 when they meet. */
export function apart(a: Feature, b: Feature): number {
  if (meets(a, b)) return 0; const o = centre(a), P = (p: LngLat) => project(p, o[1], o[0]), ps = (s: [LngLat, LngLat][]) => s.map(([p, q]) => [P(p), P(q)] as const), A = ps(segs(a)), B = ps(segs(b)); let best = Infinity;
  const d = (p: number[], [q, r]: readonly [number[], number[]]) => { const x = r[0] - q[0], y = r[1] - q[1], L = x * x + y * y, t = L ? Math.max(0, Math.min(1, ((p[0] - q[0]) * x + (p[1] - q[1]) * y) / L)) : 0; return Math.hypot(p[0] - q[0] - t * x, p[1] - q[1] - t * y); };
  for (const s of A) for (const t of B) best = Math.min(best, d(s[0], t), d(s[1], t), d(t[0], s), d(t[1], s)); return best;
}
/** Features of one layer that touch, lie inside, or lie near the features of another. */
export function pickByPlace(feats: Feature[], by: Feature[], how: 'touch' | 'inside' | 'near', metres = 0): Feature[] {
  if (!by.length) throw new Error('The other layer is empty.'); if (how === 'near' && !(metres > 0)) throw new Error('Enter a distance above 0.'); const areas = polys(by); if (how === 'inside' && !areas.length) throw new Error('The other layer has no areas.');
  if (how === 'inside') return feats.filter((f) => areas.some((a) => { const E = segs(a), pts = f.type === 'Polygon' ? rings(f)[0] : line(f); return pts.every((p) => inRings(p, rings(a))) && (f.type === 'Point' || !segs(f).some((s) => E.some((e) => cross(s, e)))); }));
  if (how === 'touch') return feats.filter((f) => by.some((b) => meets(f, b)));
  return feats.filter((f) => { const b = bbox([f]), y = metres / 110000, x = y / Math.cos((b[1] * Math.PI) / 180), wide = [b[0] - x, b[1] - y, b[2] + x, b[3] + y]; return by.some((g) => touch(wide, bbox([g])) && apart(f, g) <= metres); });
}
/** Adds the fields of the area that holds the middle of each feature. */
export function joinByPlace(feats: Feature[], areas: Feature[]): Feature[] {
  const A = polys(areas).map((f) => ({ f, b: bbox([f]) })); if (!A.length) throw new Error('The other layer has no areas.');
  return feats.map((f) => { const c = centre(f), hit = A.find(({ f: a, b }) => c[0] >= b[0] && c[0] <= b[2] && c[1] >= b[1] && c[1] <= b[3] && inRings(c, rings(a)))?.f; const props: Feature['props'] = { ...f.props, inside: hit?.name ?? '' }; if (hit) for (const [k, v] of Object.entries(hit.props)) props[k in f.props ? `${k}_2` : k] = v; return { ...f, props }; });
}
/** Adds columns of a table where two fields hold the same text. */
export function joinTable(feats: Feature[], field: string, rows: Record<string, string | number>[], key: string): { feats: Feature[]; matched: number } {
  const norm = (v: unknown) => String(v ?? '').trim().toLowerCase(), M = new Map<string, Record<string, string | number>>(); for (const r of rows) { const k = norm(r[key]); if (k && !M.has(k)) M.set(k, r); } let matched = 0;
  const out = feats.map((f) => { const r = M.get(norm(field === 'name' ? f.name : f.props[field])); if (!r) return f; matched++; const props = { ...f.props }; for (const [k, v] of Object.entries(r)) if (k !== key) props[k in f.props ? `${k}_2` : k] = v; return { ...f, props }; });
  if (!matched) throw new Error('No row of the table matches this field. Check that both hold the same names or codes.'); return { feats: out, matched };
}
/** Writes a new field from a formula such as [plots] / [area_kanal]. */
export function calcField(feats: Feature[], name: string, formula: string): Feature[] {
  const n = name.trim(); if (!n) throw new Error('Give the new field a name.'); const f = compile(formula, ['name', ...fields(feats)]);
  return feats.map((x) => { const v = f((k) => (k === 'name' ? x.name : x.props[k])); return { ...x, props: { ...x.props, [n]: typeof v === 'number' ? (Number.isFinite(v) ? +v.toPrecision(12) : '') : v } }; });
}
export const SQM_PER_KANAL = 20 * 225 * 0.09290304;
/** Adds area, length and position. One kanal is 20 marla of 225 sq ft. */
export function measure(feats: Feature[]): Feature[] {
  return feats.map((f) => { const c = centre(f), z = utmZone(c[0]), u = toUTM(c[0], c[1], z), r = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d, a = featureArea(f), l = featureLength(f);
    return { ...f, props: { ...f.props, ...(f.type === 'Polygon' ? { area_sqm: r(a, 1), area_kanal: r(a / SQM_PER_KANAL, 2), area_acre: r(a / 4046.8564224, 3), area_ha: r(a / 10000, 3) } : {}), ...(f.type !== 'Point' ? { [f.type === 'Polygon' ? 'perimeter_m' : 'length_m']: r(l, 1) } : {}), lon: r(c[0], 6), lat: r(c[1], 6), utm_zone: z, utm_e: r(u.easting, 1), utm_n: r(u.northing, 1) } }; });
}
/** Removes points that change the shape by less than a distance (Douglas and Peucker 1973). */
export function simplify(feats: Feature[], metres: number): Feature[] {
  if (!(metres > 0)) throw new Error('Enter a distance above 0.');
  const thin = (p: LngLat[]) => { if (p.length < 3) return p; const q = p.map((x) => project(x, p[0][1], p[0][0])), keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const todo = [[0, p.length - 1]];
    while (todo.length) { const [a, b] = todo.pop()!, dx = q[b][0] - q[a][0], dy = q[b][1] - q[a][1], L = dx * dx + dy * dy; let far = -1, at = 0; for (let i = a + 1; i < b; i++) { const t = L ? Math.max(0, Math.min(1, ((q[i][0] - q[a][0]) * dx + (q[i][1] - q[a][1]) * dy) / L)) : 0, d = Math.hypot(q[i][0] - q[a][0] - t * dx, q[i][1] - q[a][1] - t * dy); if (d > far) { far = d; at = i; } } if (far > metres) { keep[at] = 1; todo.push([a, at], [at, b]); } }
    return p.filter((_, i) => keep[i]); };
  const ring = (r: LngLat[]) => { let k = 0, d = -1; r.forEach((p, i) => { const v = haversine(r[0], p); if (v > d) { d = v; k = i; } }); const out = [...thin(r.slice(0, k + 1)), ...thin([...r.slice(k), r[0]]).slice(1, -1)]; return out.length < 3 ? r : out; };
  return feats.map((f) => (f.type === 'Point' ? f : f.type === 'LineString' ? { ...f, coords: thin(line(f)) } : { ...f, coords: rings(f).map(ring) }));
}
/** Changes the kind of shape: areas to their edges, closed lines to areas, or everything to its corner points. */
export function reshape(feats: Feature[], to: 'edges' | 'areas' | 'corners'): Feature[] {
  if (to === 'edges') return polys(feats).flatMap((f) => rings(f).map((r): Feature => ({ ...f, type: 'LineString', coords: shut(r) })));
  if (to === 'corners') return feats.flatMap((f) => (f.type === 'Polygon' ? rings(f).flat() : line(f)).map((p, i): Feature => ({ name: `${f.name} ${i + 1}`, type: 'Point', coords: [p], props: { ...f.props, corner: i + 1 } })));
  const out = feats.filter((f) => f.type === 'LineString').flatMap((f): Feature[] => { const p = line(f), c = p.length > 3 && haversine(p[0], p[p.length - 1]) < 0.5; return c ? [{ ...f, type: 'Polygon', coords: [open(p)] }] : []; }); if (!out.length) throw new Error('This layer has no closed lines. A line is closed when it ends where it starts.'); return out;
}
/** A point every so many metres along each line or edge. */
export function along(feats: Feature[], metres: number): Feature[] {
  if (!(metres > 0)) throw new Error('Enter a distance above 0.'); const lines = feats.flatMap((f) => (f.type === 'Point' ? [] : f.type === 'Polygon' ? rings(f).map(shut) : [line(f)]).map((p) => ({ f, p }))); if (!lines.length) throw new Error('This layer has no lines.');
  if (lines.reduce((s, { f }) => s + featureLength(f), 0) / metres > 50000) throw new Error('This makes more than 50,000 points. Use a longer distance.');
  return lines.flatMap(({ f, p }) => { const out: Feature[] = []; let next = 0, gone = 0; for (let i = 1; i < p.length; i++) { const d = haversine(p[i - 1], p[i]); while (d && next <= gone + d + 1e-6) { const t = Math.min(1, (next - gone) / d); out.push({ name: `${f.name} at ${Math.round(next)} m`, type: 'Point', coords: [[p[i - 1][0] + t * (p[i][0] - p[i - 1][0]), p[i - 1][1] + t * (p[i][1] - p[i - 1][1])]], props: { along_m: Math.round(next * 10) / 10 } }); next += metres; } gone += d; } return out; });
}
/** The same number of random points in every area. The same seed always gives the same points. */
export function scatter(areas: Feature[], each: number, seed = 1): Feature[] {
  const A = polys(areas), n = Math.round(each); if (!A.length) throw new Error('This layer has no areas.'); if (!(n > 0) || n * A.length > 50000) throw new Error('Ask for 1 to 50,000 points in all.'); const r = rng(seed);
  return A.flatMap((a) => { const [w, s, e, t] = bbox([a]), out: Feature[] = []; for (let k = 0; out.length < n && k < n * 2000; k++) { const p: LngLat = [w + r() * (e - w), s + r() * (t - s)]; if (inRings(p, rings(a))) out.push({ name: `${a.name} ${out.length + 1}`, type: 'Point', coords: [p], props: { area: a.name } }); } return out; });
}

// ---------------------------------------------------------------- routes
export interface Net { pts: LngLat[]; links: { to: number; m: number }[][] }
/** Joins lines into a network. Lines meet where they share a point; ends closer than `snap` metres are joined. */
export function network(lines: Feature[], snap = 1): Net {
  const pts: LngLat[] = [], links: Net['links'] = [], cells = new Map<string, number[]>(), L = lines.filter((f) => f.type === 'LineString'); if (!L.length) throw new Error('The road layer has no lines.'); const lat = line(L[0])[0][1], dy = Math.max(snap, 0.01) / 110574, dx = dy / Math.cos((lat * Math.PI) / 180);
  const node = (p: LngLat) => { const X = Math.floor(p[0] / dx), Y = Math.floor(p[1] / dy); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const k of cells.get(`${X + i},${Y + j}`) ?? []) if (haversine(pts[k], p) <= snap) return k; pts.push(p); links.push([]); const k = `${X},${Y}`; cells.set(k, [...(cells.get(k) ?? []), pts.length - 1]); return pts.length - 1; };
  for (const f of L) { let a = node(line(f)[0]); for (const p of line(f).slice(1)) { const b = node(p); if (a !== b) { const m = haversine(pts[a], pts[b]); links[a].push({ to: b, m }); links[b].push({ to: a, m }); } a = b; } } return { pts, links };
}
const nearestNode = (n: Net, p: LngLat) => { let k = 0, d = Infinity; n.pts.forEach((q, i) => { const v = haversine(p, q); if (v < d) { d = v; k = i; } }); return { k, d }; };
/** Distance from one or more starts to every point of the network (Dijkstra 1959, binary heap). */
export function walk(n: Net, from: { k: number; d: number }[], limit = Infinity): { dist: Float64Array; prev: Int32Array } {
  const dist = new Float64Array(n.pts.length).fill(Infinity), prev = new Int32Array(n.pts.length).fill(-1), h: [number, number][] = [];
  const push = (d: number, k: number) => { let i = h.push([d, k]) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }, pop = () => { const t = h[0], l = h.pop()!; if (h.length) { h[0] = l; for (let i = 0; ;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[i][0] <= h[c][0]) break; [h[c], h[i]] = [h[i], h[c]]; i = c; } } return t; };
  for (const { k, d } of from) if (d <= limit && d < dist[k]) { dist[k] = d; push(d, k); }
  while (h.length) { const [d, k] = pop(); if (d > dist[k]) continue; for (const { to, m } of n.links[k]) if (d + m < dist[to] && d + m <= limit) { dist[to] = d + m; prev[to] = k; push(d + m, to); } } return { dist, prev };
}
/** Shortest way along the lines between two places. */
export function route(lines: Feature[], a: LngLat, b: LngLat, snap = 1): Feature {
  const n = network(lines, snap), s = nearestNode(n, a), e = nearestNode(n, b), { dist, prev } = walk(n, [{ k: s.k, d: 0 }]); if (dist[e.k] === Infinity) throw new Error('These two places are not joined by the lines of this layer.');
  const path: LngLat[] = []; for (let k = e.k; k >= 0; k = prev[k]) path.unshift(n.pts[k]); if (path.length < 2) throw new Error('Both places are at the same point of the network.');
  return { name: 'Shortest route', type: 'LineString', coords: path, props: { length_m: Math.round(dist[e.k]), start_gap_m: Math.round(s.d), end_gap_m: Math.round(e.d) } };
}
/** The parts of the network within a walking or driving distance of any of the places, cut exactly at the limit. */
export function reach(lines: Feature[], from: Feature[], metres: number, snap = 1): Feature[] {
  if (!(metres > 0)) throw new Error('Enter a distance above 0.'); if (!from.length) throw new Error('The start layer is empty.'); const n = network(lines, snap), { dist } = walk(n, from.map((f) => nearestNode(n, centre(f))), metres), out: Feature[] = [], add = (p: LngLat[], d: number) => out.push({ name: 'Within reach', type: 'LineString', coords: p, props: { distance_m: Math.round(d) } });
  n.links.forEach((ls, a) => { for (const { to: b, m } of ls) { if (a > b) continue; const A = dist[a], B = dist[b], left = Math.max(0, metres - A), right = Math.max(0, metres - B), at = (t: number): LngLat => [n.pts[a][0] + t * (n.pts[b][0] - n.pts[a][0]), n.pts[a][1] + t * (n.pts[b][1] - n.pts[a][1])]; if (A === Infinity && B === Infinity) continue; if (left + right >= m) add([n.pts[a], n.pts[b]], Math.min(A, B)); else { if (left > 0 && A < Infinity) add([n.pts[a], at(left / m)], A); if (right > 0 && B < Infinity) add([at(1 - right / m), n.pts[b]], B); } } });
  if (!out.length) throw new Error('No part of the network is within this distance.'); return out;
}
