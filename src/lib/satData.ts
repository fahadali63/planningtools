// Makes the maps of the Satellite Monitor from free public files. No keys. Only the map area is asked for.
import { fromCustomClient, fromUrl } from 'geotiff';
import { inRings } from '../calc/gisOps';
import { iso, monthNo, monthOf } from '../calc/indicators';
import { rowHectares, terrain, type Grid } from '../calc/landcover';
import { combine, correlate, decibel, forestUrl, gainAt, index, monthsIn, nearPasses, place, plain, powerMean, reach, readGain, readMesh, tiles10, waterUrl, type Pass, type ProductId, type Span } from '../calc/sat';
import { monthly, pool } from './gibs';
import { EsaClient, boxKm, findScenes, heights, makeGrid, net, readWindow, tilesFor, worldCover, type Box, type Say, type Scene } from './landData';

export interface Ask extends Span { product: ProductId; months: number[]; how: 'median' | 'mean'; cloud: number; /** Most images to combine. */ most: number; fast: boolean }
export interface Made { grid: Grid & { metres: number }; /** One layer, or three for a colour image. */ layers: Float32Array[]; images: { date: string; note?: string }[]; what: string; total?: number }
type G = Grid & { metres: number };
const RS2 = ['cndwi', 'cndbi'], BIG = { allowFullFile: false, blockSize: 524288, cacheSize: 200 } as object;
const empty = (n: number) => new Float32Array(n).fill(NaN);

/** Largest area for a product, in km on the longer side. */
export const reachKm = (p: ProductId): number => (['mndvi', 'mevi', 'mlst', 'mrain', 'height', 'slope', 'shade'].includes(p) ? 2500 : ['cndvi', 'cevi'].includes(p) ? 800 : 160);
export function gridFor(box: Box, p: ProductId, fast: boolean): G {
  const k = fast ? 0.25 : 1;
  if (['mndvi', 'mevi', 'mlst', 'cndvi', 'cevi', ...RS2].includes(p)) return makeGrid(box, 1000, 500_000 * k);
  if (p === 'mrain') return makeGrid(box, 2000, 60_000); if (p === 'people') return makeGrid(box, 100, 300_000 * k);
  if (['height', 'slope', 'shade'].includes(p)) return makeGrid(box, 30, 800_000 * k); if (['occurrence', 'seasonality', 'recurrence', 'change', 'treecover2000', 'lossyear', 'gain'].includes(p)) return makeGrid(box, 30, 1_500_000 * k);
  return makeGrid(box, 10, 700_000 * k);
}

// ------------------------------------------------------------------ Sentinel-2
const NEED: Partial<Record<ProductId, string[]>> = { rgb: ['B04', 'B03', 'B02'], false: ['B08', 'B04', 'B03'], ndvi: ['B08', 'B04'], evi: ['B08', 'B04', 'B02'], ndwi: ['B03', 'B08'], ndbi: ['B11', 'B08'] };
async function optical(g: G, a: Ask, id: 'rgb' | 'false' | 'ndvi' | 'evi' | 'ndwi' | 'ndbi', say: Say): Promise<{ layers: Float32Array[]; images: Made['images'] }> {
  const need = NEED[id]!, colour = need.length === 3 && id !== 'evi', n = g.w * g.h, deep = colour ? 3 : 1, stack: Float32Array[][] = Array.from({ length: deep }, () => []), used = new Map<string, Scene>(), years = new Map<number, number[]>();
  for (const k of monthsIn(a, a.months)) { const { y, m } = monthOf(k); years.set(y, [...(years.get(y) ?? []), m]); }
  if ([...years.values()].flat().length > 36) throw new Error('Choose at most 36 months at a time for Sentinel-2.');
  const tiles = tilesFor(g); if (tiles.length > 9) throw new Error('This area is too large for Sentinel-2 at one go. Choose a district or a smaller box.');
  for (const t of tiles) {
    say(`Looking for clear images of tile ${t.id}`);
    const list = (await Promise.all([...years].map(([y, m]) => findScenes(t.id, y, m)))).flat().filter((s) => s.cloud <= a.cloud && s.date >= a.from && s.date <= a.to).sort((x, y) => x.cloud - y.cloud).slice(0, a.most); let slot = 0, done = 0;
    await pool(list, async (sc) => {
      const read = async (b: string) => readWindow(await fromUrl(`${sc.base}/${b}.tif`, { allowFullFile: false } as object), t.box, g.metres), [scl, ...w] = await Promise.all(['SCL', ...need].map(read)); if (!scl || w.some((x) => !x)) return;
      const cells: number[] = []; let low = Infinity; t.cells.forEach((_, i) => { const s = scl.at(t.e[i], t.n[i]), v = w.map((x) => x!.at(t.e[i], t.n[i])); if ((s === 2 || (s >= 4 && s <= 7) || s === 11) && v.every(Boolean)) { cells.push(i); for (const q of v) if (q < low) low = q; } });
      if (cells.length < 20) return; const off = low >= 1000 ? 1000 : 0, k = slot++; // images since 2022 can carry an extra 1000
      for (let d = 0; d < deep; d++) stack[d][k] ??= empty(n);
      for (const i of cells) { const v = w.map((x) => (x!.at(t.e[i], t.n[i]) - off) / 10000), c = t.cells[i]; if (colour) v.forEach((q, d) => { stack[d][k][c] = q; }); else { const b = { blue: 0, green: 0, red: 0, nir: 0, swir: 0 }; need.forEach((q, j) => { b[({ B02: 'blue', B03: 'green', B04: 'red', B08: 'nir', B11: 'swir' } as const)[q as 'B02']] = v[j]; }); stack[0][k][c] = index(id as 'ndvi', b); } }
      used.set(sc.id, sc);
    }, (d) => { done = d; say(`Reading images of tile ${t.id}, ${done} of ${list.length}`); }, 3);
  }
  if (!used.size) throw new Error(`No Sentinel-2 image with at most ${a.cloud}% cloud was found for these dates. Allow more cloud or choose a longer period.`);
  say('Combining the images'); return { layers: stack.map((s) => combine(s, a.how)), images: [...used.values()].map((s) => ({ date: s.date, note: `${Math.round(s.cloud)}% cloud` })).sort((x, y) => (x.date < y.date ? -1 : 1)) };
}

// ------------------------------------------------------------------ Sentinel-1
const S1 = 'https://sentinel-s1-l1c.s3.eu-central-1.amazonaws.com', outlines = new Map<string, Promise<[number, number][] | null>>();
const outline = (path: string) => { let p = outlines.get(path); if (!p) { p = net(`${S1}/${path}/productInfo.json`).then(async (r) => (r.ok ? (((await r.json()).footprint.coordinates.flat(1) as [number, number][][])[0] ?? null) : null)); p.catch(() => outlines.delete(path)); outlines.set(path, p); } return p; };
const middle = (r: [number, number][]) => ({ lon: (Math.min(...r.map((p) => p[0])) + Math.max(...r.map((p) => p[0]))) / 2, lat: (Math.min(...r.map((p) => p[1])) + Math.max(...r.map((p) => p[1]))) / 2 });
interface Flight { date: string; morning: boolean; cover: number; list: Pass[] }
/** Finds the radar passes over a box on the given days. */
async function flights(box: Box, days: string[], say: Say): Promise<Flight[]> {
  const lon = (box[0] + box[2]) / 2, lat = (box[1] + box[3]) / 2, spots = Array.from({ length: 49 }, (_, i): [number, number] => [box[0] + (((i % 7) + 0.5) / 7) * (box[2] - box[0]), box[1] + ((((i / 7) | 0) + 0.5) / 7) * (box[3] - box[1])]), out: Flight[] = [];
  await pool(days, async (d) => {
    const [y, m, dd] = d.split('-').map(Number), r = await net(`${S1}/?list-type=2&delimiter=/&prefix=GRD/${y}/${m}/${dd}/IW/DV/`); if (!r.ok) return;
    const near = nearPasses([...(await r.text()).matchAll(/<CommonPrefixes><Prefix>([^<]+)<\/Prefix>/g)].map((x) => x[1]), lon), groups = new Map<string, Pass[]>(); for (const p of near) { const k = `${p.sat}${p.orbit}${p.morning}`; groups.set(k, [...(groups.get(k) ?? []), p]); }
    await Promise.all([...groups.values()].map(async (g) => {
      const aim = p6(g[0], lon), first = g.reduce((a, b) => (Math.abs(b.start - aim) < Math.abs(a.start - aim) ? b : a)), o = await outline(first.path); if (!o) return; const c = middle(o), at = reach(first, c, lat); if (Math.abs(lat - c.lat) < 25 && Math.abs(at.lon - lon) > 4) return;
      const hits: Pass[] = [], seen = new Set<number>(); for (const p of g.filter((x) => Math.abs(x.start - at.start) < 60)) { const f = await outline(p.path); if (!f) continue; let any = false; spots.forEach((s, i) => { if (inRings(s, [f])) { seen.add(i); any = true; } }); if (any) hits.push(p); }
      if (hits.length) out.push({ date: d, morning: g[0].morning, cover: seen.size / spots.length, list: hits });
    }));
  }, (k) => say(`Looking for radar passes, day ${k} of ${days.length}`), 5);
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}
const p6 = (p: Pass, lon: number) => { const d = Math.floor(p.start / 86400) * 86400, t = d + ((((p.morning ? 6 : 18) - lon / 15 + 24) % 24) * 3600); return t; };
/** Days to search. The satellites repeat their paths every 12 days, so a long period is searched in blocks of 12 days. */
export function searchDays(a: Span & { months: number[] }, blocks: number): string[] {
  const all: string[] = []; for (let t = Date.parse(a.from); t <= Math.min(Date.parse(a.to), Date.now()); t += 864e5) { const d = new Date(t); if (a.months.includes(d.getUTCMonth() + 1)) all.push(d.toISOString().slice(0, 10)); }
  if (all.length <= blocks * 12) return all; return [...new Set(Array.from({ length: blocks }, (_, b) => { const s = Math.round((b * (all.length - 12)) / Math.max(1, blocks - 1)); return all.slice(s, s + 12); }).flat())];
}
async function radar(g: G, a: Ask, pol: 'vv' | 'vh', say: Say): Promise<{ layers: Float32Array[]; images: Made['images'] }> {
  const found = await flights(g.box, searchDays(a, a.fast ? 2 : 3), say); if (!found.length) throw new Error('No radar image was found for these dates. Choose a longer period.');
  // Morning and evening passes look from opposite sides, so only one kind is combined: the one that covers more of the area.
  const best = (m: boolean) => { const l = found.filter((f) => f.morning === m); return { l, c: Math.max(0, ...l.map((f) => f.cover)) }; }, A = best(true), B = best(false), pick = A.c > B.c + 0.05 || (Math.abs(A.c - B.c) <= 0.05 && A.l.length >= B.l.length) ? A : B, good = pick.l.filter((f) => f.cover >= pick.c * 0.6), most = Math.min(good.length, a.most), use = Array.from({ length: most }, (_, i) => good[most === 1 ? good.length - 1 : Math.round((i * (good.length - 1)) / (most - 1))]);
  const maps = await pool(use, async (f) => {
    const v = empty(g.w * g.h);
    for (const p of f.list) {
      const text = async (u: string) => { const r = await net(`${S1}/${p.path}/annotation/${u}iw-${pol}.xml`); if (!r.ok) throw new Error('A radar image could not be read. Try again.'); return r.text(); }, [mx, cx, tiff] = await Promise.all([text(''), text('calibration/calibration-'), fromUrl(`${S1}/${p.path}/measurement/iw-${pol}.tiff`, BIG)]), at = place(readMesh(mx), g), gain = readGain(cx); if (!at.any) continue;
      const full = await tiff.getImage(0), W = full.getWidth(); let img = full, k = 1; for (let i = 1, n = await tiff.getImageCount(); i < n; i++) { const t = await tiff.getImage(i), s = W / t.getWidth(); if (10 * s <= g.metres * 1.2 && s > k) { img = t; k = s; } }
      let x0 = Infinity, x1 = -1, y0 = Infinity, y1 = -1; for (let i = 0; i < v.length; i++) if (at.line[i] === at.line[i]) { x0 = Math.min(x0, at.pixel[i]); x1 = Math.max(x1, at.pixel[i]); y0 = Math.min(y0, at.line[i]); y1 = Math.max(y1, at.line[i]); }
      const win = [Math.floor(x0 / k), Math.floor(y0 / k), Math.min(img.getWidth(), Math.ceil(x1 / k) + 1), Math.min(img.getHeight(), Math.ceil(y1 / k) + 1)], w = win[2] - win[0], h = win[3] - win[1]; if (w < 1 || h < 1) continue;
      const dn = (await img.readRasters({ window: win, samples: [0], interleave: true })) as unknown as Uint16Array;
      for (let i = 0; i < v.length; i++) if (at.line[i] === at.line[i] && v[i] !== v[i]) v[i] = decibel(dn[Math.min(h - 1, Math.max(0, Math.floor(at.line[i] / k) - win[1])) * w + Math.min(w - 1, Math.max(0, Math.floor(at.pixel[i] / k) - win[0]))], gainAt(gain, at.line[i], at.pixel[i]));
    }
    return v;
  }, (d) => say(`Reading radar images, ${d} of ${use.length}`), 2);
  return { layers: [a.how === 'mean' ? powerMean(maps) : combine(maps, 'median')], images: use.map((f) => ({ date: f.date, note: `${f.list[0].sat.replace('S', 'Sentinel-')}, ${f.morning ? 'morning' : 'evening'} pass` })) };
}

// ------------------------------------------------------------------ files in 10 degree tiles
async function fromTiles(g: G, id: ProductId, url: (t: { lon: number; lat: number }) => string, say: Say): Promise<Float32Array> {
  const out = empty(g.w * g.h), [w, s, e, n] = g.box, dx = (e - w) / g.w, dy = (n - s) / g.h, list = tiles10(g.box); let found = false;
  for (const [k, t] of list.entries()) {
    say(`Reading the map, part ${k + 1} of ${list.length}`);
    let tiff; try { tiff = await fromUrl(url(t), BIG); } catch { continue; } // there is no file where there is only sea
    const win = await readWindow(tiff, [Math.max(w, t.lon), Math.max(s, t.lat - 10), Math.min(e, t.lon + 10), Math.min(n, t.lat)], 0.00025); if (!win) continue; found = true;
    for (let y = 0; y < g.h; y++) { const lat = n - (y + 0.5) * dy; if (lat > t.lat || lat <= t.lat - 10) continue; for (let x = 0; x < g.w; x++) { const lon = w + (x + 0.5) * dx; if (lon >= t.lon && lon < t.lon + 10) out[y * g.w + x] = plain(id, win.at(lon, lat)); } }
  }
  if (!found) throw new Error('This map has no data here, or its server did not answer. Check the internet and try again.'); return out;
}
/** People per hectare. Every 30 m cell of the source is added to the cell of the grid that holds it, so the total is kept. */
async function people(g: G, mask: Uint8Array, say: Say): Promise<{ v: Float32Array; total: number }> {
  const [w, s, e, n] = g.box, sum = new Float64Array(g.w * g.h), ha = rowHectares(g), list = [20, 30].flatMap((la) => [60, 70].map((lo) => ({ la, lo }))).filter((t) => t.lo < e && t.lo + 10 > w && t.la < n && t.la + 10 > s); if (!list.length || w < 60 || e > 80 || s < 20 || n > 40) throw new Error('The population map in FPro covers Pakistan only.');
  for (const [k, t] of list.entries()) {
    say(`Reading the population map, part ${k + 1} of ${list.length}`);
    const tiff = await fromCustomClient(new EsaClient(`/api/land?people=${t.la}_${t.lo}`), BIG), img = await tiff.getImage(0), [ox, oy] = img.getOrigin(), r = img.getResolution()[0], X = (lon: number) => Math.min(img.getWidth(), Math.max(0, Math.round((lon - ox) / r))), Y = (lat: number) => Math.min(img.getHeight(), Math.max(0, Math.round((oy - lat) / r)));
    // The files overlap a little, so each one is read only inside its own 10 degrees.
    const x0 = X(Math.max(w, t.lo)), x1 = X(Math.min(e, t.lo + 10)), y0 = Y(Math.min(n, t.la + 10)), y1 = Y(Math.max(s, t.la)); if (x1 <= x0 || y1 <= y0) continue;
    const d = (await img.readRasters({ window: [x0, y0, x1, y1], interleave: true })) as unknown as Float64Array, W = x1 - x0;
    for (let i = 0; i < d.length; i++) { if (!(d[i] > 0)) continue; const c = Math.floor(((ox + (x0 + (i % W) + 0.5) * r - w) / (e - w)) * g.w), q = Math.floor(((n - (oy - (y0 + ((i / W) | 0) + 0.5) * r)) / (n - s)) * g.h); if (c >= 0 && q >= 0 && c < g.w && q < g.h) sum[q * g.w + c] += d[i]; }
  }
  let total = 0; const v = new Float32Array(sum.length); sum.forEach((p, i) => { if (mask[i]) total += p; v[i] = p / ha[(i / g.w) | 0]; }); return { v, total };
}

// ------------------------------------------------------------------ monthly maps
const KIND = { mndvi: 'ndvi', mevi: 'evi', mlst: 'lst', mrain: 'rain', cndvi: 'ndvi', cevi: 'evi' } as const;
/** Before 2018 only the older temperature satellite flew. One satellite is used for the whole period, because the two differ by a few degrees. */
export const oldHeat = (from: string, to: string) => +from.slice(0, 4) < 2018 && +to.slice(0, 4) < 2026;
async function months(g: G, a: Ask, kind: 'ndvi' | 'evi' | 'lst' | 'rain', old: boolean, say: Say): Promise<{ at: number[]; v: Float32Array[] }> {
  const list = monthsIn(a, a.months), what = { ndvi: 'greenness', evi: 'greenness', lst: 'ground temperature', rain: 'rain' }[kind]; if (list.length > 120) throw new Error('Choose at most 120 months at a time.');
  const got = await pool(list, (m) => monthly(kind, m, g, old).catch((e) => { if (/changed the colours/.test((e as Error).message)) throw e; return null; }), (d) => say(`Reading ${what}, month ${d} of ${list.length}`)), ok = got.flatMap((v, i) => (v?.some((x) => x === x) ? [i] : [])); return { at: ok.map((i) => list[i]), v: ok.map((i) => got[i]!) };
}

export async function makeMap(box: Box, a: Ask, maskOf: (g: Grid) => Uint8Array, say: Say, heat = oldHeat(a.from, a.to)): Promise<Made> {
  const p = a.product, grid = gridFor(box, p, a.fast), mask = maskOf(grid), cutTo = (v: Float32Array) => v.map((x, i) => (mask[i] ? x : NaN)), [kx, ky] = boxKm(box), max = reachKm(p);
  if (Math.max(kx, ky) > max) throw new Error(`This map works for areas up to ${max} km across. This one is ${Math.round(Math.max(kx, ky))} km.`);
  const done = (layers: Float32Array[], images: Made['images'], what: string, total?: number): Made => { const cut = layers.map(cutTo); if (!cut[0].some((x) => x === x)) throw new Error(p === 'lossyear' ? 'No tree loss was found in this area.' : p === 'gain' ? 'No tree gain was found in this area.' : ['occurrence', 'seasonality', 'recurrence', 'change'].includes(p) ? 'No water was found in this area.' : 'No data was found in this area for these dates.'); return { grid, layers: cut, images, what, total }; };
  if (a.from > a.to) throw new Error('The end date is before the start date.');
  if (p in NEED) { const r = await optical(grid, a, p as 'ndvi', say); return done(r.layers, r.images, `${a.how === 'mean' ? 'Average' : 'Median'} of ${r.images.length} image${r.images.length === 1 ? '' : 's'}`); }
  if (p === 'vv' || p === 'vh') { const r = await radar(grid, a, p, say); return done(r.layers, r.images, `${a.how === 'mean' ? 'Average' : 'Median'} of ${r.images.length} pass${r.images.length === 1 ? '' : 'es'}`); }
  if (p === 'cover') { const c = await worldCover(grid, 2021, say); return done([Float32Array.from(c, (v) => v || NaN)], [], 'ESA WorldCover 2021'); }
  if (p === 'height' || p === 'slope' || p === 'shade') { const z = await heights(grid, say); return done([p === 'height' ? z : terrain(z, grid)[p]], [], 'Terrain Tiles'); }
  if (p === 'people') { const r = await people(grid, mask, say); return done([r.v], [], 'High Resolution Settlement Layer 1.5', r.total); }
  if (['occurrence', 'seasonality', 'recurrence', 'change'].includes(p)) return done([await fromTiles(grid, p, (t) => waterUrl(p, t), say)], [], 'Global Surface Water 1.4');
  if (['treecover2000', 'lossyear', 'gain'].includes(p)) return done([await fromTiles(grid, p, (t) => forestUrl(p, t), say)], [], 'Global Forest Change 1.13');
  const label = (at: number[]) => at.map((m) => ({ date: iso(m).slice(0, 7) }));
  if (p === 'mndvi' || p === 'mevi' || p === 'mlst' || p === 'mrain') {
    const r = await months(grid, a, KIND[p], heat, say); if (!r.v.length) throw new Error(`NASA has no map for these dates. ${p === 'mlst' ? 'Ground temperature starts in 2012.' : 'The last month or two may not be ready yet.'}`);
    // The newest months may not be ready yet. They are left out, and the label says how many months were added.
    if (p === 'mrain') { if (r.at.some((m, i) => m !== monthsIn(a, a.months)[i])) throw new Error('Rain is missing for a month in the middle of this period, so a total would be too low. Choose other dates.'); return done([r.v[0].map((_, i) => r.v.reduce((s, v) => s + v[i], 0))], label(r.at), `Total of ${r.v.length} month${r.v.length === 1 ? '' : 's'}`); }
    return done([combine(r.v, a.how)], label(r.at), `${a.how === 'mean' ? 'Average' : 'Median'} of ${r.v.length} month${r.v.length === 1 ? '' : 's'}`);
  }
  // Correlation over time with ground temperature, month by month
  const t = await months(grid, a, 'lst', heat, say); let s: { at: number[]; v: Float32Array[] };
  if (p === 'cndvi' || p === 'cevi') s = await months(grid, a, KIND[p], false, say);
  else { s = { at: [], v: [] }; const id = p === 'cndwi' ? 'ndwi' : 'ndbi'; if (t.at.length > 24) throw new Error('Choose at most 24 months for this map.'); for (const [i, m] of t.at.entries()) { const { y, m: mm } = monthOf(m), to = new Date(Date.UTC(y, mm, 0)).toISOString().slice(0, 10); try { const r = await optical(grid, { ...a, from: iso(m), to, months: [mm], most: 2, how: 'mean' }, id, () => say(`Reading Sentinel-2, month ${i + 1} of ${t.at.length}`)); s.at.push(m); s.v.push(r.layers[0]); } catch (e) { if (!/No Sentinel-2 image/.test((e as Error).message)) throw e; } } }
  const both = s.at.filter((m) => t.at.includes(m)); if (both.length < 6) throw new Error(`Only ${both.length} months have both maps. At least 6 are needed, better 12 or more.`);
  return done([correlate(both.map((m) => s.v[s.at.indexOf(m)]), both.map((m) => t.v[t.at.indexOf(m)]))], label(both), `Correlation over ${both.length} months`);
}
export const thisMonth = () => { const d = new Date(); return monthNo(d.getUTCFullYear(), d.getUTCMonth() + 1); };
