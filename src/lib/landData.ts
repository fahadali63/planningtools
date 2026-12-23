// Reads free public land data straight into the browser. No keys and no accounts. Only the area you pick is asked for.
//   Sentinel-2 L2A images (Copernicus) and Terrain Tiles heights: Amazon open data. ESA WorldCover: through FPro's own small function. OpenStreetMap: Overpass.
import { fromCustomClient, fromUrl, BaseClient, BaseResponse, type GeoTIFF } from 'geotiff';
import { contours as d3contours } from 'd3-contour';
import { toUTM, utmZone, type Feature, type LngLat } from '../calc/geo';
import type { Day } from '../calc/drought';
import { BANDS, fromEsa, mgrsTile, type Bands, type Grid } from '../calc/landcover';

export type Say = (text: string) => void;
export type Box = [number, number, number, number];
const S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com';
export const boxKm = (b: Box) => { const c = Math.cos((((b[1] + b[3]) / 2) * Math.PI) / 180); return [(b[2] - b[0]) * 111.32 * c, (b[3] - b[1]) * 111.32] as const; };
/** Cells of `metres` ground size over the box, made larger when there would be more than `max` of them. */
export function makeGrid(box: Box, metres: number, max = 1_000_000): Grid & { metres: number } {
  const [kx, ky] = boxKm(box), m = Math.max(metres, Math.sqrt((kx * ky * 1e6) / max));
  return { box, w: Math.max(2, Math.round((kx * 1000) / m)), h: Math.max(2, Math.round((ky * 1000) / m)), metres: m };
}
export const net = async (url: string, init?: RequestInit) => { try { return await fetch(url, init); } catch { throw new Error('Could not reach the data server. Check your internet connection and try again.'); } };

/** Reads the part of a cloud GeoTIFF that covers [x0, y0, x1, y1] in its own coordinates, at about `res` units per cell. */
export async function readWindow(tiff: GeoTIFF, [x0, y0, x1, y1]: Box, res: number) {
  const full = await tiff.getImage(0), [ox, oy] = full.getOrigin(), r0 = full.getResolution()[0], W = full.getWidth(), H = full.getHeight();
  let img = full, k = 1; const n = await tiff.getImageCount();
  for (let i = 1; i < n; i++) { const t = await tiff.getImage(i), s = W / t.getWidth(); if (r0 * s <= res * 1.01 && s > k) { img = t; k = s; } }
  const r = r0 * k, clip = (v: number, m: number) => Math.min(m, Math.max(0, v));
  const win = [clip(Math.floor((x0 - ox) / r) - 1, img.getWidth()), clip(Math.floor((oy - y1) / r) - 1, img.getHeight()), clip(Math.ceil((x1 - ox) / r) + 1, img.getWidth()), clip(Math.ceil((oy - y0) / r) + 1, img.getHeight())];
  const w = win[2] - win[0], h = win[3] - win[1]; if (w <= 0 || h <= 0 || H <= 0) return null;
  const data = (await img.readRasters({ window: win, samples: [0], interleave: true })) as unknown as Uint16Array;
  return { at: (x: number, y: number) => { const c = Math.floor((x - ox) / r) - win[0], q = Math.floor((oy - y) / r) - win[1]; return c < 0 || q < 0 || c >= w || q >= h ? 0 : data[q * w + c]; } };
}

// ------------------------------------------------------------------ ESA WorldCover
class Piece extends BaseResponse { constructor(private r: Response, private range: string) { super(); } get status() { return this.r.ok ? 206 : this.r.status; } getHeader(n: string) { return (n.toLowerCase() === 'content-range' ? this.range : this.r.headers.get(n)) ?? undefined; } async getData() { return this.r.arrayBuffer(); } }
export class EsaClient extends BaseClient {
  async request({ headers = {}, signal }: { headers?: Record<string, string>; signal?: AbortSignal } = {}) {
    const m = /bytes=(\d+)-(\d+)/.exec(headers.Range ?? headers.range ?? '')!, r = await net(`${this.url}&from=${m[1]}&to=${m[2]}`, { signal });
    if (!r.ok) throw new Error((await r.text()).slice(0, 160)); if (!r.headers.get('x-range')) throw new Error('The land data service is not running on this copy of FPro.');
    return new Piece(r, r.headers.get('x-range')!);
  }
}
/** ESA WorldCover (10 m) turned into the planning classes. */
export async function worldCover(g: Grid, year: 2020 | 2021, say: Say): Promise<Uint8Array> {
  const out = new Uint8Array(g.w * g.h), [w, s, e, n] = g.box, dx = (e - w) / g.w, dy = (n - s) / g.h, lo = (v: number) => Math.floor(v / 3) * 3;
  let found = false;
  for (let la = lo(s); la < n; la += 3) for (let lg = lo(w); lg < e; lg += 3) {
    say(`Reading ESA land cover ${year}`);
    const id = `${la < 0 ? 'S' : 'N'}${String(Math.abs(la)).padStart(2, '0')}${lg < 0 ? 'W' : 'E'}${String(Math.abs(lg)).padStart(3, '0')}`;
    const tiff = await fromCustomClient(new EsaClient(`/api/land?year=${year}&tile=${id}`), { allowFullFile: false } as object);
    const win = await readWindow(tiff, [Math.max(w, lg), Math.max(s, la), Math.min(e, lg + 3), Math.min(n, la + 3)], Math.min(dx, dy)); if (!win) continue; found = true;
    for (let y = 0; y < g.h; y++) { const lat = n - (y + 0.5) * dy; if (lat < la || lat >= la + 3) continue; for (let x = 0; x < g.w; x++) { const lon = w + (x + 0.5) * dx; if (lon >= lg && lon < lg + 3) out[y * g.w + x] = fromEsa(win.at(lon, lat)); } }
  }
  if (!found) throw new Error('ESA WorldCover has no data here.');
  return out;
}

// ------------------------------------------------------------------ Sentinel-2
export interface Scene { id: string; date: string; cloud: number; base: string }
interface TileJob { zone: number; id: string; cells: Int32Array; e: Float64Array; n: Float64Array; box: Box }

/** Splits the grid between the satellite tiles that cover it. */
export function tilesFor(g: Grid): TileJob[] {
  const [w, s, e, n] = g.box, map = new Map<string, { zone: number; c: number[]; e: number[]; n: number[] }>();
  if (s < 0) throw new Error('This tool covers places north of the equator.');
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const lon = w + ((x + 0.5) * (e - w)) / g.w, lat = n - ((y + 0.5) * (n - s)) / g.h, zone = utmZone(lon), u = toUTM(lon, lat, zone), id = mgrsTile(lon, lat, u.easting, u.northing, zone).id;
    const t = map.get(id) ?? map.set(id, { zone, c: [], e: [], n: [] }).get(id)!; t.c.push(y * g.w + x); t.e.push(u.easting); t.n.push(u.northing);
  }
  const range = (a: number[]) => a.reduce((r, v) => [Math.min(r[0], v), Math.max(r[1], v)], [Infinity, -Infinity]);
  return [...map].map(([id, t]) => { const E = range(t.e), N = range(t.n); return { id, zone: t.zone, cells: Int32Array.from(t.c), e: Float64Array.from(t.e), n: Float64Array.from(t.n), box: [E[0], N[0], E[1], N[1]] }; });
}
/** Every image of a tile taken in these months, clearest first. */
export async function findScenes(tile: string, year: number, months: number[]): Promise<Scene[]> {
  const [, z, b, q] = /^(\d+)(\w)(\w\w)$/.exec(tile)!;
  const lists = await Promise.all(months.map(async (m) => {
    const r = await net(`${S2}/?list-type=2&delimiter=/&prefix=sentinel-s2-l2a-cogs/${z}/${b}/${q}/${year}/${m}/`); if (!r.ok) return [];
    return [...(await r.text()).matchAll(/<CommonPrefixes><Prefix>([^<]+)\/<\/Prefix>/g)].map((x) => x[1]);
  }));
  const scenes = await Promise.all(lists.flat().map(async (p): Promise<Scene | null> => {
    const id = p.split('/').pop()!, r = await net(`${S2}/${p}/${id}.json`); if (!r.ok) return null;
    const j = await r.json(), a = j.properties; if ((a['s2:nodata_pixel_percentage'] ?? 0) > 90) return null;
    return { id, date: String(a.datetime).slice(0, 10), cloud: Number(a['eo:cloud_cover'] ?? 100), base: `${S2}/${p}` };
  }));
  return scenes.filter((x): x is Scene => !!x).sort((x, y) => x.cloud - y.cloud);
}
/** Clear-sky colours for the grid. Cloudy cells are filled from the next clearest images; cells never clear stay at zero. */
export async function sentinel(g: Grid & { metres: number }, year: number, months: number[], say: Say): Promise<{ bands: Bands; clear: Uint8Array; scenes: Scene[] }> {
  const n = g.w * g.h, bands = Object.fromEntries(BANDS.map((b) => [b, new Float32Array(n)])) as Bands, clear = new Uint8Array(n), used = new Map<string, Scene>();
  for (const t of tilesFor(g)) {
    say(`Looking for clear images of tile ${t.id}`);
    const scenes = (await findScenes(t.id, year, months)).slice(0, 5); let left = t.cells.length, tried = 0;
    for (const sc of scenes) {
      if (left < t.cells.length * 0.002) break;
      say(`Reading the image of ${sc.date} (${Math.round(sc.cloud)}% cloud)`);
      const open = async (b: string) => { const tiff = await fromUrl(`${sc.base}/${b}.tif`, { allowFullFile: false } as object); return readWindow(tiff, t.box, g.metres); };
      const scl = await open('SCL'); if (!scl) continue;
      tried++;
      // Bright roofs are often marked as cloud. A cell marked in three images, the last one nearly cloudless, is a roof.
      const roof = tried > 2 && sc.cloud < 10, take = new Uint8Array(t.cells.length); let got = 0;
      t.cells.forEach((c, i) => { if (!clear[c]) { const s = scl.at(t.e[i], t.n[i]); if (s === 2 || s === 4 || s === 5 || s === 6 || s === 7 || s === 11 || (roof && (s === 8 || s === 9))) { take[i] = 1; got++; } } });
      if (got < Math.max(20, t.cells.length * 0.001)) continue;
      const w = await Promise.all(BANDS.map(open)); if (w.some((x) => !x)) continue;
      // Images since 2022 carry an extra 1000 unless the archive has already removed it. Real ground is never that bright everywhere.
      let low = Infinity; t.cells.forEach((_, i) => { if (take[i]) for (const x of w) { const v = x!.at(t.e[i], t.n[i]); if (v) low = Math.min(low, v); } }); const off = low >= 1000 ? 1000 : 0;
      t.cells.forEach((c, i) => { if (!take[i]) return; if (!w[0]!.at(t.e[i], t.n[i])) return; BANDS.forEach((b, k) => { bands[b][c] = (w[k]!.at(t.e[i], t.n[i]) - off) / 10000; }); clear[c] = 1; left--; });
      used.set(sc.id, sc);
    }
  }
  if (!used.size) throw new Error('No clear satellite image was found for these months. Try another season or year.');
  return { bands, clear, scenes: [...used.values()] };
}

// ------------------------------------------------------------------ heights
/** Ground heights in metres from Terrain Tiles (SRTM and others). About 30 m detail in Pakistan. */
export async function heights(g: Grid, say: Say): Promise<Float32Array> {
  const [w, s, e, n] = g.box, X = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z, Y = (lat: number, z: number) => { const r = (lat * Math.PI) / 180; return ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * 2 ** z; };
  let z = 12; while (z > 6 && (Math.floor(X(e, z)) - Math.floor(X(w, z)) + 1) * (Math.floor(Y(s, z)) - Math.floor(Y(n, z)) + 1) > 36) z--;
  const x0 = Math.floor(X(w, z)), x1 = Math.floor(X(e, z)), y0 = Math.floor(Y(n, z)), y1 = Math.floor(Y(s, z)), cols = x1 - x0 + 1, W = cols * 256, H = (y1 - y0 + 1) * 256, all = new Float32Array(W * H);
  let done = 0; const total = cols * (y1 - y0 + 1);
  await Promise.all(Array.from({ length: total }, async (_, i) => {
    const tx = i % cols, ty = (i / cols) | 0, r = await net(`https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${z}/${x0 + tx}/${y0 + ty}.png`); if (!r.ok) throw new Error('Heights are missing for part of this area.');
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(256, 256), k = c.getContext('2d', { willReadFrequently: true })!; k.drawImage(bmp, 0, 0); const d = k.getImageData(0, 0, 256, 256).data;
    for (let j = 0; j < 65536; j++) all[(ty * 256 + (j >> 8)) * W + tx * 256 + (j & 255)] = d[j * 4] * 256 + d[j * 4 + 1] + d[j * 4 + 2] / 256 - 32768;
    say(`Reading heights, ${++done} of ${total}`);
  }));
  const out = new Float32Array(g.w * g.h);
  for (let y = 0; y < g.h; y++) { const fy = Math.min(H - 1.001, Math.max(0, (Y(n - ((y + 0.5) * (n - s)) / g.h, z) - y0) * 256 - 0.5)), b = fy | 0, v = fy - b; for (let x = 0; x < g.w; x++) { const fx = Math.min(W - 1.001, Math.max(0, (X(w + ((x + 0.5) * (e - w)) / g.w, z) - x0) * 256 - 0.5)), a = fx | 0, u = fx - a, i = b * W + a; out[y * g.w + x] = (all[i] * (1 - u) + all[i + 1] * u) * (1 - v) + (all[i + W] * (1 - u) + all[i + W + 1] * u) * v; } }
  return out;
}
/** Contour lines every `step` metres. */
export function contourLines(z: Float32Array, g: Grid, step: number): Feature[] {
  let lo = Infinity, hi = -Infinity; for (const v of z) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const levels: number[] = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) levels.push(v);
  if (levels.length > 400) throw new Error('Too many contour lines. Use a larger contour interval.');
  const [w, s, e, n] = g.box, edge = (p: number[]) => p[0] <= 0.5 || p[1] <= 0.5 || p[0] >= g.w - 0.5 || p[1] >= g.h - 0.5;
  return d3contours().size([g.w, g.h]).thresholds(levels)(z as unknown as number[]).flatMap((c) => c.coordinates.flat().flatMap((ring) => {
    const parts: number[][][] = [[]]; ring.forEach((p, i) => { if (i && edge(p) && edge(ring[i - 1])) parts.push([]); parts[parts.length - 1].push(p); }); // the frame of the area is not a contour
    return parts.filter((p) => p.length > 1).map((p): Feature => ({ name: `${c.value} m`, type: 'LineString', coords: p.map(([x, y]): LngLat => [w + (x / g.w) * (e - w), n - (y / g.h) * (n - s)]), props: { elev_m: c.value } }));
  }));
}

// ------------------------------------------------------------------ OpenStreetMap
export interface OsmLayer { id: string; name: string; note: string; q: string[] }
export const OSM_LAYERS: OsmLayer[] = [
  { id: 'roads', name: 'Roads and streets', note: 'With type, name and surface', q: ['way["highway"]'] },
  { id: 'buildings', name: 'Building footprints', note: 'Areas up to about 100 sq km', q: ['way["building"]', 'relation["building"]["type"="multipolygon"]'] },
  { id: 'landuse', name: 'Land use areas', note: 'Residential, commercial, industrial, farmland', q: ['way["landuse"]', 'relation["landuse"]["type"="multipolygon"]'] },
  { id: 'water', name: 'Water and canals', note: 'Rivers, canals, drains, lakes', q: ['way["waterway"]', 'way["natural"="water"]', 'relation["natural"="water"]["type"="multipolygon"]'] },
  { id: 'green', name: 'Parks and green areas', note: 'Parks, playgrounds, woods', q: ['way["leisure"~"^(park|garden|playground|pitch)$"]', 'way["natural"="wood"]', 'relation["leisure"="park"]["type"="multipolygon"]'] },
  { id: 'education', name: 'Schools and colleges', note: 'Schools, colleges, universities', q: ['nwr["amenity"~"^(school|college|university|kindergarten)$"]'] },
  { id: 'health', name: 'Hospitals and clinics', note: 'Hospitals, clinics, pharmacies', q: ['nwr["amenity"~"^(hospital|clinic|doctors|pharmacy)$"]'] },
  { id: 'worship', name: 'Places of worship', note: 'Mosques, churches, temples', q: ['nwr["amenity"="place_of_worship"]'] },
  { id: 'shops', name: 'Shops and markets', note: 'Shops, markets, banks, fuel', q: ['nwr["shop"]', 'nwr["amenity"~"^(marketplace|bank|fuel|restaurant)$"]'] },
  { id: 'transit', name: 'Public transport', note: 'Bus stops, stations, rail lines', q: ['node["highway"="bus_stop"]', 'nwr["railway"~"^(station|halt|rail|subway|light_rail)$"]', 'nwr["amenity"="bus_station"]'] },
  { id: 'power', name: 'Power lines', note: 'Lines, towers, substations', q: ['way["power"~"^(line|minor_line)$"]', 'nwr["power"="substation"]'] },
  { id: 'admin', name: 'Administrative boundaries', note: 'Tehsil, district and lower limits, drawn as lines', q: ['relation["boundary"="administrative"]'] },
];
type Pt = { lat: number; lon: number };
interface El { type: string; id: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: (Pt | null)[]; members?: { type: string; role: string; geometry?: (Pt | null)[] }[] }
const same = (a: LngLat, b: LngLat) => a[0] === b[0] && a[1] === b[1];
const line = (g?: (Pt | null)[]) => (g ?? []).filter((p): p is Pt => !!p).map((p): LngLat => [p.lon, p.lat]);
/** Joins separate lines end to end into closed rings. */
function joinRings(lines: LngLat[][]): LngLat[][] {
  const pool = lines.filter((l) => l.length > 1).map((l) => [...l]), out: LngLat[][] = [];
  while (pool.length) {
    const r = pool.pop()!;
    for (let go = true; go && !same(r[0], r[r.length - 1]);) { go = false; for (let i = 0; i < pool.length; i++) { const l = pool[i], end = r[r.length - 1]; if (same(l[0], end)) r.push(...l.slice(1)); else if (same(l[l.length - 1], end)) r.push(...[...l].reverse().slice(1)); else continue; pool.splice(i, 1); go = true; break; } }
    if (r.length > 3 && same(r[0], r[r.length - 1])) out.push(r.slice(0, -1));
  }
  return out;
}
const inside = (p: LngLat, r: LngLat[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** Turns the Overpass answer into points, lines and areas. */
export function readOsm(els: El[], layer: string): Feature[] {
  const KEEP = ['highway', 'building', 'landuse', 'waterway', 'natural', 'leisure', 'amenity', 'shop', 'railway', 'power', 'admin_level', 'surface', 'lanes', 'oneway', 'width', 'maxspeed', 'access', 'foot', 'bicycle', 'motor_vehicle', 'motorcar', 'junction', 'oneway:bicycle', 'height', 'building:levels', 'addr:street', 'operator', 'religion', 'name:ur'];
  return els.flatMap((el): Feature[] => {
    const t = el.tags ?? {}, props: Feature['props'] = { layer, osm_id: `${el.type}/${el.id}` }; KEEP.forEach((k) => { if (t[k]) props[k.replace(':', '_')] = t[k]; });
    const name = t['name:en'] ?? t.name ?? t[Object.keys(t).find((k) => KEEP.includes(k)) ?? ''] ?? layer, make = (type: Feature['type'], coords: Feature['coords']): Feature => ({ name, type, coords, props });
    if (el.type === 'node') return [make('Point', [[el.lon!, el.lat!]])];
    if (el.type === 'way') { const p = line(el.geometry); if (p.length < 2) return []; const shut = p.length > 3 && same(p[0], p[p.length - 1]) && !(t.highway && t.area !== 'yes') && !t.railway && !(t.waterway && t.waterway !== 'riverbank'); return [shut ? make('Polygon', [p.slice(0, -1)]) : make('LineString', p)]; }
    const ways = (role: (r: string) => boolean) => (el.members ?? []).filter((m) => m.type === 'way' && role(m.role)).map((m) => line(m.geometry));
    if (layer === 'admin') return ways((r) => r !== 'inner').filter((l) => l.length > 1).map((l) => make('LineString', l));
    const holes = joinRings(ways((r) => r === 'inner')); return joinRings(ways((r) => r !== 'inner')).map((o) => make('Polygon', [o, ...holes.filter((h) => inside(h[0], o))]));
  });
}
/** Servers that did not answer, and until when they are left alone. A server that refuses FPro is not asked again until the page is reloaded, because repeated tries can lead to a ban. */
const resting = new Map<string, number>();
const HOSTS = [{ url: 'https://overpass-api.de', tries: 1 }, { url: 'https://overpass.private.coffee', tries: 3 }]; // the second has several machines, and some of them can be broken
/** Shown when the backup source was used. */
export const BACKUP = 'The OpenStreetMap servers did not answer, so this came from OpenFreeMap: the same map, updated less often and with fewer details. Small streets are marked "unclassified", and long roads come in pieces.';
export const fromBackup = (f: Feature[]) => f.some((x) => x.props.source === 'OpenFreeMap');
/** Features from OpenStreetMap: the query servers first, then the same map from OpenFreeMap. */
export async function osm(layer: OsmLayer, [w, s, e, n]: Box, say: Say): Promise<Feature[]> {
  const q = `[out:json][timeout:60][maxsize:134217728];(${layer.q.map((x) => `${x}(${s},${w},${n},${e});`).join('')});out tags geom;`; let large = false;
  for (const { url, tries } of HOSTS) {
    if ((resting.get(url) ?? 0) > Date.now()) continue;
    say(`Asking OpenStreetMap for ${layer.name.toLowerCase()}`);
    for (let i = 1; i <= tries; i++) {
      try {
        const stop = AbortSignal.timeout(75000), r = await fetch(`${url}/api/interpreter`, { method: 'POST', body: new URLSearchParams({ data: q }), signal: stop });
        if (r.status === 406 || r.status === 403) { resting.set(url, Infinity); break; }
        if (r.ok) { const j = await r.json(); if (!j.remark || j.elements.length) return readOsm(j.elements, layer.id); large = true; break; } // a broken machine sends a web page instead, which fails here
        if (r.status === 429 || r.status === 504) i = tries;
      } catch { /* try again below */ }
      if (i < tries) await new Promise((ok) => setTimeout(ok, 600)); else resting.set(url, Date.now() + 300000);
    }
  }
  try { return await (await import('./osmTiles')).osmTiles(layer.q, layer.id, [w, s, e, n], say); } catch (x) {
    const m = (x as Error).message; if (/too large|no such data/.test(m)) throw x; if (large) throw new Error('This area is too large for one request. Pick a smaller area.');
    throw new Error(navigator.onLine === false ? 'You are offline. Connect to the internet and try again.' : 'None of the three OpenStreetMap sources answered. Wait a few minutes and try again.');
  }
}

export interface Place { name: string; at: LngLat; box: Box }
/** Finds a place by name with OpenStreetMap's Nominatim. Call it once per button press, never while typing (their rule). */
export async function findPlace(text: string): Promise<Place[]> {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
  if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180) return [{ name: `${m[1]}, ${m[2]}`, at: [+m[2], +m[1]], box: [+m[2] - 0.01, +m[1] - 0.01, +m[2] + 0.01, +m[1] + 0.01] }];
  const r = await net(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=en&q=${encodeURIComponent(text)}`); if (!r.ok) throw new Error('The place search is busy. Wait a moment and try again.');
  return ((await r.json()) as { display_name: string; lat: string; lon: string; boundingbox: string[] }[]).map((p) => { const [s, n, w, e] = p.boundingbox.map(Number); return { name: p.display_name, at: [+p.lon, +p.lat], box: [w, s, e, n] }; });
}

/** Daily weather for one point since 1985 from NASA POWER, with the ground height it uses. The last few days are not there yet. */
export async function weather(lat: number, lon: number, say: Say): Promise<{ days: Day[]; elev: number }> {
  say('Reading daily weather since 1985 from NASA');
  const r = await net(`https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR,T2M_MAX,T2M_MIN,RH2M,WS2M,ALLSKY_SFC_SW_DWN,GWETROOT&community=AG&longitude=${lon.toFixed(4)}&latitude=${lat.toFixed(4)}&start=19850101&end=${new Date().toISOString().slice(0, 10).replace(/-/g, '')}&format=JSON`);
  if (!r.ok) throw new Error('The NASA weather service did not answer. Try again in a minute.');
  const j = await r.json(), p = j.properties.parameter as Record<string, Record<string, number>>, v = (k: string, d: string) => (p[k][d] === undefined || p[k][d] <= -998 ? NaN : p[k][d]);
  const days = Object.keys(p.PRECTOTCORR).sort().map((d): Day => ({ date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, rain: v('PRECTOTCORR', d), tmax: v('T2M_MAX', d), tmin: v('T2M_MIN', d), rh: v('RH2M', d), wind: v('WS2M', d), sun: v('ALLSKY_SFC_SW_DWN', d), root: v('GWETROOT', d) }));
  while (days.length && ![days[days.length - 1].rain, days[days.length - 1].tmax, days[days.length - 1].root].every(Number.isFinite)) days.pop();
  if (days.length < 9000) throw new Error('NASA has no long weather record for this point.'); return { days, elev: j.geometry.coordinates[2] ?? 0 };
}
