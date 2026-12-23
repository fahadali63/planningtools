// Travel on a road layer by walking, cycling or driving. The rules (which roads are open to whom, one-way streets, signed limits) follow giscraft by Sandra Schipal (MIT).
// Pure functions. Speeds are given by the caller, because they are typical values the user can change.
import { haversine, type Feature, type LngLat } from './geo';
import { centre } from './gisOps';
import { walk } from './gisMore';
import { cellAt, gridOver, toAreas, type Raster } from './raster';

export type Mode = 'walk' | 'bike' | 'car';
export interface Speeds { walk: number; bike: number; /** Share of a signed limit that traffic reaches, 0 to 1. */ limit: number; /** km/h for each road type */ car: Record<string, number>; /** Link roads against their road, 0 to 1. */ link: number }
export const CAR_ROADS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service'];
const FOOT = new Set(['footway', 'pedestrian', 'path', 'steps', 'track', 'cycleway', 'bridleway', 'corridor', 'road', ...CAR_ROADS.slice(1), ...CAR_ROADS.slice(1, 5).map((r) => `${r}_link`)]), BIKE = new Set(['cycleway', 'path', 'track', 'road', ...CAR_ROADS.slice(2), ...CAR_ROADS.slice(2, 5).map((r) => `${r}_link`)]);
const no = (v?: string) => v === 'no' || v === 'private', yes = (v?: string) => v === 'yes' || v === 'designated' || v === 'permissive';
/** Speed and directions on one road, or null when it is closed to this mode. A line without a road type counts as an ordinary street. */
export function usage(p: Feature['props'], mode: Mode, s: Speeds): { kmh: number; ahead: boolean; back: boolean } | null {
  const t = (k: string) => (p[k] === undefined || p[k] === '' ? undefined : String(p[k]).toLowerCase()), hw = t('highway') ?? 'unclassified', o = t('oneway'), one = o === '-1' || o === 'reverse' ? -1 : o === 'yes' || o === 'true' || o === '1' || (o !== 'no' && /^(roundabout|circular)$/.test(t('junction') ?? '')) ? 1 : 0, dir = (kmh: number, d: number) => ({ kmh, ahead: d >= 0, back: d <= 0 });
  if (mode === 'walk') { if (yes(t('foot'))) return dir(s.walk, 0); if (no(t('foot')) || t('foot') === 'use_sidepath' || no(t('access'))) return null; return FOOT.has(hw) ? dir(s.walk, 0) : null; }
  if (mode === 'bike') { const b = t('bicycle'); if (no(b) || b === 'use_sidepath' || (no(t('access')) && !yes(b))) return null; return yes(b) || BIKE.has(hw) ? dir(s.bike, t('oneway_bicycle') === 'no' ? 0 : one) : null; }
  if (no(t('access')) || no(t('motor_vehicle')) || no(t('motorcar'))) return null; const link = hw.endsWith('_link'), base = s.car[hw.replace('_link', '')]; if (!base) return null;
  const m = /^(\d+(?:\.\d+)?)\s*(mph)?/.exec(t('maxspeed') ?? ''), kmh = m && +m[1] > 0 ? +m[1] * (m[2] ? 1.609344 : 1) * s.limit : base * (link ? s.link : 1); return dir(kmh, hw.startsWith('motorway') && !one && o !== 'no' ? 1 : one);
}
interface TimeNet { pts: LngLat[]; links: { to: number; m: number }[][] }
/** The network of roads open to a mode. `m` on each link is seconds. */
export function timeNet(roads: Feature[], mode: Mode, s: Speeds, snap = 1): TimeNet {
  const pts: LngLat[] = [], links: TimeNet['links'] = [], cells = new Map<string, number[]>(), L = roads.filter((f) => f.type === 'LineString'); if (!L.length) throw new Error('The road layer has no lines.');
  const dy = Math.max(snap, 0.01) / 110574, dx = dy / Math.cos((((L[0].coords as LngLat[])[0][1]) * Math.PI) / 180), node = (p: LngLat) => { const X = Math.floor(p[0] / dx), Y = Math.floor(p[1] / dy); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const k of cells.get(`${X + i},${Y + j}`) ?? []) if (haversine(pts[k], p) <= snap) return k; pts.push(p); links.push([]); const k = `${X},${Y}`, l = cells.get(k); if (l) l.push(pts.length - 1); else cells.set(k, [pts.length - 1]); return pts.length - 1; };
  for (const f of L) { const u = usage(f.props, mode, s); if (!u || !(u.kmh > 0)) continue; const c = f.coords as LngLat[]; let a = node(c[0]); for (const p of c.slice(1)) { const b = node(p); if (a !== b) { const sec = haversine(pts[a], pts[b]) / (u.kmh / 3.6); if (u.ahead) links[a].push({ to: b, m: sec }); if (u.back) links[b].push({ to: a, m: sec }); } a = b; } }
  if (!pts.length) throw new Error(`No road in this layer is open for ${{ walk: 'walking', bike: 'cycling', car: 'driving' }[mode]}.`); return { pts, links };
}
const near = (n: TimeNet, p: LngLat) => { let k = 0, d = Infinity; n.pts.forEach((q, i) => { const v = haversine(p, q); if (v < d) { d = v; k = i; } }); return { k, d }; };
/** The quickest way between two places. */
export function trip(roads: Feature[], from: LngLat, to: LngLat, mode: Mode, s: Speeds, snap = 1): Feature {
  const n = timeNet(roads, mode, s, snap), a = near(n, from), b = near(n, to), { dist, prev } = walk(n, [{ k: a.k, d: 0 }]); if (dist[b.k] === Infinity) throw new Error('There is no way between these two places on the roads of this layer. One-way streets or a gap in the roads can cause this.');
  const path: LngLat[] = []; for (let k = b.k; k >= 0; k = prev[k]) path.unshift(n.pts[k]); if (path.length < 2) throw new Error('Both places are at the same point of the road network.');
  const m = path.slice(1).reduce((t, p, i) => t + haversine(path[i], p), 0); return { name: 'Quickest route', type: 'LineString', coords: path, props: { minutes: +(dist[b.k] / 60).toFixed(1), length_m: Math.round(m), start_gap_m: Math.round(a.d), end_gap_m: Math.round(b.d) } };
}
/** Areas that can be reached within each of the limits (minutes), as bands. Land counts when it lies within `gap` metres of a reached road. */
export function reachAreas(roads: Feature[], starts: Feature[], minutes: number[], mode: Mode, s: Speeds, gap = 60, snap = 1): Feature[] {
  const lim = [...new Set(minutes)].filter((m) => m > 0).sort((a, b) => a - b); if (!lim.length) throw new Error('Enter at least one time above 0, such as 5, 10, 15.'); if (!starts.length) throw new Error('The start layer is empty.'); if (!(gap > 0)) throw new Error('Enter a distance from the road above 0.');
  const n = timeNet(roads, mode, s, snap), most = lim[lim.length - 1] * 60, { dist } = walk(n, starts.map((f) => ({ k: near(n, centre(f)).k, d: 0 })), most), hit = n.pts.filter((_, i) => dist[i] <= most), lat = (hit[0][1] * Math.PI) / 180, px = gap / (111320 * Math.cos(lat)), py = gap / 111320;
  let w = Infinity, so = Infinity, e = -Infinity, no = -Infinity; const grow = (p: LngLat) => { w = Math.min(w, p[0]); so = Math.min(so, p[1]); e = Math.max(e, p[0]); no = Math.max(no, p[1]); }; hit.forEach(grow); n.links.forEach((l, a) => { if (dist[a] < most) l.forEach((x) => grow(n.pts[x.to])); });
  const wide = Math.max((e - w) * 111320 * Math.cos(lat), (no - so) * 111320) + 4 * gap, cell = Math.max(gap / 8, wide / 1000), g = gridOver([w - 2 * px, so - 2 * py, e + 2 * px, no + 2 * py], cell), best = new Float32Array(g.w * g.h).fill(Infinity);
  const mark = (p: LngLat, sec: number) => { const k = cellAt(g, p); if (k >= 0 && sec < best[k]) best[k] = sec; };
  n.links.forEach((l, a) => { if (dist[a] > most) return; for (const { to, m } of l) { const A = n.pts[a], B = n.pts[to], steps = Math.max(1, Math.ceil((haversine(A, B) / cell) * 1.5)); for (let i = 0; i <= steps; i++) { const t = i / steps, sec = dist[a] + t * m; if (sec > most) break; mark([A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1])], sec); } } });
  const r = Math.ceil(gap / cell), around: [number, number][] = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) * cell <= gap) around.push([x, y]);
  const values = new Float32Array(best.length).fill(NaN); best.forEach((sec, k) => { if (sec === Infinity) return; const band = lim.find((m) => sec <= m * 60)!, x0 = k % g.w, y0 = (k / g.w) | 0; for (const [dx, dy] of around) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= g.w || y >= g.h) continue; const q = y * g.w + x; if (!(values[q] <= band)) values[q] = band; } });
  const ras: Raster = { grid: g, values }; return toAreas(ras).map((f) => { const m = Number(Object.values(f.props).find((v) => lim.includes(Number(v)))); return { ...f, name: `Up to ${m} min`, props: { minutes: m } }; });
}
