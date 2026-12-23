// OpenStreetMap data read from OpenFreeMap map tiles. Used when the OpenStreetMap query servers do not answer.
// The tiles hold the same map with fewer details, cut into squares. Here the pieces get their OpenStreetMap tags back and are joined again.
import { VectorTile, type VectorTileFeature } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import { dissolve } from '../calc/gisOps';
import type { Feature, LngLat } from '../calc/geo';

type Box = [number, number, number, number];
type Tags = Record<string, string>;
type P = [number, number];
const Z = 14, HERE = 'OpenFreeMap', MOST = 800;

// ------------------------------------------------------------------ which features a query asks for
/** Reads queries such as way["highway"~"^(primary|trunk)$"] and answers whether some tags fit one of them. */
export function asks(q: string[]): (t: Tags, point: boolean) => boolean {
  const all = q.map((s) => ({ node: s.startsWith('node'), want: [...s.matchAll(/\["([^"]+)"(?:(=|~)"([^"]*)")?\]/g)].filter((m) => m[1] !== 'type').map((m) => ({ k: m[1], fit: m[2] === '=' ? (v: string) => v === m[3] : m[2] === '~' ? (v: string) => new RegExp(m[3]).test(v) : () => true })) }));
  return (t, point) => all.some((s) => (!s.node || point) && s.want.every((w) => t[w.k] !== undefined && w.fit(t[w.k])));
}

// ------------------------------------------------------------------ tile names back to OpenStreetMap tags
const AMENITY = new Set('school college university kindergarten hospital clinic doctors dentist pharmacy veterinary bank atm bureau_de_change fuel restaurant cafe fast_food food_court ice_cream bar pub marketplace library police fire_station courthouse townhall community_centre post_office post_box cinema theatre arts_centre parking bicycle_parking motorcycle_parking toilets bus_station shelter recycling'.split(' '));
const SHOP = new Set('shop grocery clothing_store bakery butcher hairdresser alcohol_shop laundry car bicycle music library'.split(' '));
const LEISURE = new Set('park garden playground pitch sports_centre stadium golf_course swimming_pool track'.split(' '));
export function tagsOf(layer: string, p: Record<string, unknown>): Tags | null {
  const c = String(p.class ?? ''), s = String(p.subclass ?? '');
  if (layer === 'transportation') {
    if (c === 'rail' || c === 'transit') return { railway: s || 'rail' };
    if (['ferry', 'aerialway', 'pier', 'bridge'].includes(c) || s === 'platform') return null;
    const t: Tags = { highway: c.endsWith('_construction') ? 'construction' : c === 'path' ? s || 'path' : c === 'minor' ? 'unclassified' : c === 'service' ? 'service' : p.ramp && /^(motorway|trunk|primary|secondary|tertiary)$/.test(c) ? `${c}_link` : c };
    if (p.oneway) t.oneway = Number(p.oneway) < 0 ? '-1' : 'yes'; for (const k of ['surface', 'access', 'foot', 'bicycle']) if (p[k]) t[k] = String(p[k]); return t;
  }
  if (layer === 'building') return { building: 'yes', ...(p.render_height ? { height: String(p.render_height) } : {}) };
  if (layer === 'water') return c === 'swimming_pool' ? null : { natural: 'water', water: c };
  if (layer === 'waterway') return { waterway: c };
  if (layer === 'boundary') return p.maritime ? null : { boundary: 'administrative', admin_level: String(p.admin_level) };
  if (layer === 'landuse') return ['neighbourhood', 'suburb', 'quarter'].includes(c) ? null : AMENITY.has(c) ? { amenity: c } : LEISURE.has(c) ? { leisure: c } : ['zoo', 'theme_park'].includes(c) ? { tourism: c } : { landuse: c };
  if (layer === 'landcover') return LEISURE.has(s) ? { leisure: s } : s === 'wood' || s === 'forest' ? { natural: 'wood' } : ['scrub', 'grassland', 'wetland', 'bare_rock', 'sand', 'glacier', 'heath'].includes(s) ? { natural: s } : { landuse: s || c };
  if (layer === 'poi') {
    if (c === 'place_of_worship') return { amenity: c, ...(s ? { religion: /^(brailvi|barelvi|deobandi|sunni|shia|salafi|ahl)/i.test(s) ? 'muslim' : s } : {}) };
    if (c === 'railway') return { railway: s || 'station' };
    if (s === 'bus_stop') return { highway: 'bus_stop' };
    if (AMENITY.has(s)) return { amenity: s }; if (LEISURE.has(c) || LEISURE.has(s)) return { leisure: LEISURE.has(s) ? s : c };
    if (SHOP.has(c)) return { shop: s || 'yes' }; if (c === 'office') return { office: s || 'yes' };
    return ['lodging', 'attraction', 'museum', 'monument', 'castle', 'art_gallery', 'zoo', 'theme_park', 'information'].includes(c) ? { tourism: s || c } : null;
  }
  return null;
}
const nameOf = (p: Record<string, unknown>) => String(p['name:en'] || p['name:latin'] || p.name || '');

// ------------------------------------------------------------------ cutting to the tile, so nothing is counted twice
/** The parts of a line inside the square from 0 to `m`. */
export function cutLine(l: P[], m: number): P[][] {
  const out: P[][] = []; let now: P[] = [];
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dy = b[1] - a[1]; let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, a[0]], [dx, m - a[0]], [-dy, a[1]], [dy, m - a[1]]]) { if (p === 0) { if (q < 0) ok = false; continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
    if (!ok || t0 >= t1) { if (now.length > 1) out.push(now); now = []; continue; }
    const s: P = t0 ? [a[0] + t0 * dx, a[1] + t0 * dy] : a, e: P = t1 < 1 ? [a[0] + t1 * dx, a[1] + t1 * dy] : b;
    if (!now.length || t0) { if (now.length > 1) out.push(now); now = [s]; } now.push(e); if (t1 < 1) { out.push(now); now = []; }
  }
  if (now.length > 1) out.push(now); return out;
}
/** The part of a ring inside the square from 0 to `m`. */
export function cutRing(r: P[], m: number): P[] {
  let o = r;
  for (const [k, edge, keep] of [[0, 0, 1], [0, m, -1], [1, 0, 1], [1, m, -1]] as const) {
    const n: P[] = [], ok = (p: P) => (p[k] - edge) * keep >= 0;
    o.forEach((b, i) => { const a = o[(i + o.length - 1) % o.length]; if (ok(a) !== ok(b)) { const t = (edge - a[k]) / (b[k] - a[k]); n.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } if (ok(b)) n.push(b); }); o = n;
  }
  return o;
}
const turn = (r: P[]) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
const within = (p: LngLat, r: LngLat[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

// ------------------------------------------------------------------ reading
let plan: Promise<string> | null = null, kept = new Map<string, Promise<VectorTile | null>>(), keptFor = '';
async function ask(url: string): Promise<Response> {
  for (let i = 0; ; i++) { try { const r = await fetch(url); if (r.ok || r.status === 404) return r; if (i > 1) throw new Error(`answered ${r.status}`); } catch (e) { if (i > 1) throw e; } await new Promise((ok) => setTimeout(ok, 400 * (i + 1))); }
}
const LAYERS: [RegExp, string[]][] = [[/highway|railway/, ['transportation', 'poi']], [/building/, ['building']], [/waterway|natural/, ['water', 'waterway', 'landcover']], [/landuse|leisure/, ['landuse', 'landcover', 'poi']], [/amenity|shop|office|tourism/, ['poi', 'landuse']], [/boundary/, ['boundary']]];

export async function osmTiles(q: string[], layer: string, [w, s, e, n]: Box, say: (t: string) => void): Promise<Feature[]> {
  const k = 2 ** Z, X = (lon: number) => ((lon + 180) / 360) * k, Y = (lat: number) => { const r = (lat * Math.PI) / 180; return ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * k; };
  const x0 = Math.floor(X(w)), x1 = Math.floor(X(e)), y0 = Math.floor(Y(n)), y1 = Math.floor(Y(s)), total = (x1 - x0 + 1) * (y1 - y0 + 1); if (total > MOST) throw new Error('This area is too large for one request. Pick a smaller area.');
  const text = q.join(' '), from = new Set(LAYERS.flatMap(([re, l]) => (re.test(text) ? l : []))); if (!from.size) throw new Error('The OpenStreetMap servers do not answer now, and the backup map has no such data. Try again later.');
  const url = await (plan ??= ask('https://tiles.openfreemap.org/planet').then((r) => r.json()).then((j) => j.tiles[0] as string).catch((x) => { plan = null; throw x; }));
  const key = [x0, x1, y0, y1].join(); if (key !== keptFor) { kept = new Map(); keptFor = key; }
  const fits = asks(q), edge: Feature[] = [], out: Feature[] = [], ids = Array.from({ length: total }, (_, i) => [x0 + (i % (x1 - x0 + 1)), y0 + Math.floor(i / (x1 - x0 + 1))]); let next = 0, done = 0;
  const near = (c: LngLat[]) => { let a = Infinity, b = Infinity, d = -Infinity, f = -Infinity; for (const p of c) { a = Math.min(a, p[0]); d = Math.max(d, p[0]); b = Math.min(b, p[1]); f = Math.max(f, p[1]); } return a <= e && d >= w && b <= n && f >= s; };
  const read = (t: VectorTile, tx: number, ty: number) => {
    for (const id of from) {
      const l = t.layers[id]; if (!l) continue; const m = l.extent, to = ([x, y]: P): LngLat => [((tx + x / m) / k) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + y / m)) / k))) * 180) / Math.PI];
      const names = new Map<string, string>(), seg = (a: P, b: P) => (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? `${a},${b}` : `${b},${a}`), rings = (f: VectorTileFeature) => f.loadGeometry().map((r) => r.map((p): P => [p.x, p.y]));
      if (id === 'transportation' || id === 'waterway') { const nl = id === 'waterway' ? undefined : t.layers.transportation_name; for (let i = 0; nl && i < nl.length; i++) { const f = nl.feature(i), nm = nameOf(f.properties) || String(f.properties.ref ?? ''); if (nm && f.type === 2) for (const r of rings(f)) r.forEach((p, j) => { if (j) names.set(seg(r[j - 1], p), nm); }); } }
      for (let i = 0; i < l.length; i++) {
        const f = l.feature(i), t2 = tagsOf(id, f.properties); if (!t2 || !fits(t2, f.type === 1)) continue;
        const main = Object.values(t2)[0], nm = nameOf(f.properties), props = { layer, source: HERE, ...t2 }, make = (type: Feature['type'], coords: Feature['coords'], name = nm): Feature => ({ name: name || (main === 'yes' ? layer : main), type, coords, props: { ...props } });
        if (f.type === 1) { for (const [p] of rings(f)) if (p[0] >= 0 && p[0] < m && p[1] >= 0 && p[1] < m) { const at = to(p); if (near([at])) out.push(make('Point', [at])); } continue; }
        if (f.type === 2) {
          for (const r of rings(f)) { // a line is split where its street name changes
            let part: P[] = [r[0]], was = r.length > 1 ? names.get(seg(r[0], r[1])) : undefined; const end = () => { for (const c of cutLine(part, m)) { const g = c.map(to); if (near(g)) out.push(make('LineString', g, was)); } };
            for (let j = 1; j < r.length; j++) { const now = names.get(seg(r[j - 1], r[j])); if (now !== was) { end(); part = [r[j - 1]]; was = now; } part.push(r[j]); } end();
          } continue;
        }
        // Areas: an outer ring is followed by its holes, which turn the other way.
        const polys: P[][][] = []; for (const r of rings(f)) { const o = r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r; if (o.length < 3) continue; if (turn(o) > 0 || !polys.length) polys.push([o]); else polys[polys.length - 1].push(o); }
        for (const p of polys) { const over = p[0].some(([x, y]) => x <= 0 || y <= 0 || x >= m || y >= m), c = (over ? p.map((r) => cutRing(r, m)) : p).filter((r) => r.length > 2); if (!c.length || (over && (cutRing(p[0], m).length < 3 || Math.abs(turn(c[0])) < 2))) continue; const g = make('Polygon', c.map((r) => r.map(to))); (over ? edge : out).push(g); }
      }
    }
  };
  say('The OpenStreetMap servers do not answer. Reading the same map from OpenFreeMap');
  await Promise.all(Array.from({ length: Math.min(8, total) }, async () => { while (next < total) { const [x, y] = ids[next++], id = `${x}/${y}`; let t = kept.get(id); if (!t) kept.set(id, (t = ask(url.replace('{z}', String(Z)).replace('{x}', String(x)).replace('{y}', String(y))).then(async (r) => (r.ok ? new VectorTile(new Pbf(new Uint8Array(await r.arrayBuffer()))) : null)))); let v; try { v = await t; } catch (er) { kept.delete(id); throw er; } if (v) read(v, x, y); say(`Reading the map from OpenFreeMap, ${++done} of ${total}`); } }));
  // Areas cut by the side of a tile become one again.
  const groups = new Map<string, Feature[]>(); for (const f of edge) { const g = `${f.name}|${JSON.stringify(f.props)}`; groups.set(g, [...(groups.get(g) ?? []), f]); }
  for (const g of groups.values()) { let one = g; if (g.length > 1) try { one = dissolve(g).map((f) => ({ ...f, name: g[0].name, props: { ...g[0].props } })); } catch { /* keep the pieces */ } out.push(...one); }
  // A school or park can be both an area and a point. Keep the area and give it the name.
  const kind = (f: Feature) => String(f.props.amenity ?? f.props.leisure ?? ''), areas = out.filter((f) => f.type === 'Polygon' && kind(f)), gone = new Set<Feature>();
  for (const p of out) if (p.type === 'Point' && kind(p)) { const at = (p.coords as LngLat[])[0], a = areas.find((x) => kind(x) === kind(p) && within(at, (x.coords as LngLat[][])[0])); if (a) { gone.add(p); if (a.name === kind(a) && p.name !== kind(p)) a.name = p.name; } }
  return out.filter((f) => !gone.has(f) && (f.type !== 'Polygon' || near((f.coords as LngLat[][])[0])));
}
