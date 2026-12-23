// Reads NASA map layers as numbers, for one month and for the same month in other years. Only the map area is sent.
import tables from '../data/gibs.json';
import { align, condition, daysIn, decode, iso, mean, meanOf, monthName, monthNo, monthOf, pestDays, rank, share, spiGrid, spread, stats, waterNeed, type IndId, type PestLimits, type Station } from '../calc/indicators';
import type { Grid } from '../calc/landcover';
import type { Box } from './landData';

type Kind = keyof typeof tables;
const LAYER: Record<Kind, { id: string; cell: number }> = { ndvi: { id: 'MODIS_Terra_L3_NDVI_Monthly', cell: 0.01 }, evi: { id: 'MODIS_Terra_L3_EVI_Monthly', cell: 0.01 }, lst: { id: 'VIIRS_NOAA20_L3_Land_Surface_Temp_Monthly_Day', cell: 0.01 }, soil: { id: 'SMAP_L4_Analyzed_Root_Zone_Soil_Moisture', cell: 0.05 }, rain: { id: 'MERRA2_Precipitation_Bias_Corrected_Monthly', cell: 0.25 } };
// Land surface temperature is not taken from Terra: its orbit drifts, so it passes earlier each year and shows a false cooling of several degrees since about 2020.
const SNPP = 'VIIRS_SNPP_L3_Land_Surface_Temp_Monthly_Day', FIRST = 2012, SWAP = 2018;
const maps = Object.fromEntries(Object.entries(tables).map(([k, t]) => [k, new Map(t as [number, number][])])) as Record<Kind, Map<number, number>>;
const kept = new Map<string, Promise<Float32Array>>();
export type Say = (s: string) => void;

/** A grid of at most `max` cells on its long side, never finer than the satellite. */
export function areaGrid(box: Box, max: number): Grid { const [w, s, e, n] = box, k = Math.max((e - w) / max, (n - s) / max, 0.01); return { w: Math.max(4, Math.ceil((e - w) / k)), h: Math.max(4, Math.ceil((n - s) / k)), box }; }

async function get(url: string, stop?: AbortSignal, tries = 3): Promise<Response> {
  for (let i = 1; ; i++) { try { const r = await fetch(url, { signal: stop }); if (r.ok) return r; if (r.status < 500 && r.status !== 429) throw new Error(`answered ${r.status}`); throw new Error(`busy (${r.status})`); } catch (e) { if (stop?.aborted) throw e; if (i >= tries) throw new Error(`NASA could not be reached: ${(e as Error).message}. Check the internet and try again.`); await new Promise((d) => setTimeout(d, 700 * i)); } }
}
/** One layer on one date. Coarse layers are asked for at their own size, then laid on the grid without smoothing. */
function layer(kind: Kind, date: string, g: Grid, stop?: AbortSignal, id = kind === 'lst' && +date.slice(0, 4) < SWAP ? SNPP : LAYER[kind].id): Promise<Float32Array> {
  const L = LAYER[kind], [w, s, e, n] = g.box, W = Math.min(g.w, Math.max(4, Math.ceil((e - w) / L.cell))), H = Math.min(g.h, Math.max(4, Math.ceil((n - s) / L.cell)));
  const url = `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=${id}&STYLES=&SRS=EPSG:4326&BBOX=${g.box.map((v) => v.toFixed(5)).join(',')}&WIDTH=${W}&HEIGHT=${H}&FORMAT=image/png&TRANSPARENT=true&TIME=${date}`, key = `${url}|${g.w}x${g.h}`;
  let p = kept.get(key); if (p) return p;
  p = (async () => {
    const blob = await (await get(url, stop)).blob(); if (!blob.type.startsWith('image/')) throw new Error('NASA did not send a map for this date.');
    const im = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingEnabled = false; x.drawImage(im, 0, 0); im.close();
    const { values, unknown } = decode(x.getImageData(0, 0, W, H).data, maps[kind]); if (unknown > values.length * 0.02) throw new Error('NASA has changed the colours of this layer, so its values cannot be read. FPro needs an update.');
    const k = kind === 'rain' ? 86400 * daysIn(monthNo(+date.slice(0, 4), +date.slice(5, 7))) : 1; for (let i = 0; i < values.length; i++) values[i] = kind === 'lst' ? (values[i] > 200 && values[i] < 400 ? values[i] - 273.15 : NaN) : values[i] * k;
    if (W === g.w && H === g.h) return values; return Float32Array.from({ length: g.w * g.h }, (_, i) => values[Math.floor((((i / g.w) | 0) * H) / g.h) * W + Math.floor(((i % g.w) * W) / g.w)]);
  })();
  kept.set(key, p); if (kept.size > 260) kept.delete(kept.keys().next().value!); p.catch(() => kept.delete(key)); return p;
}
/** One month of greenness, ground temperature or rain (total in mm). `old` reads the older temperature satellite, so that years before 2018 can be compared with later ones. */
export const monthly = (kind: 'ndvi' | 'evi' | 'lst' | 'rain', month: number, g: Grid, old = false, stop?: AbortSignal) => layer(kind, iso(month), g, stop, kind === 'lst' ? (old ? SNPP : LAYER.lst.id) : LAYER[kind].id);
const filled = (v: Float32Array) => v.some((x) => x === x);
export async function pool<T, R>(list: T[], f: (t: T) => Promise<R>, each: (done: number) => void, at = 6): Promise<R[]> { const out = new Array<R>(list.length); let i = 0, done = 0; await Promise.all(Array.from({ length: Math.min(at, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await f(list[k]); each(++done); } })); return out; }

/** Afternoon ground temperature of one calendar month in every year since 2012, as if one satellite had measured all of them. */
async function heat(m: number, last: number, g: Grid, say: Say, stop?: AbortSignal): Promise<{ list: number[]; v: Float32Array[] }> {
  const jobs = [...Array.from({ length: Math.min(last, 2025) - FIRST + 1 }, (_, i) => ({ y: FIRST + i, old: true })), ...Array.from({ length: last - SWAP + 1 }, (_, i) => ({ y: SWAP + i, old: false }))];
  const got = await pool(jobs, ({ y, old }) => layer('lst', iso(monthNo(y, m)), g, stop, old ? SNPP : LAYER.lst.id).catch((e) => { if (stop?.aborted) throw e; return null; }), (d) => say(`Reading ground temperature, ${d} of ${jobs.length}`)), part = (old: boolean) => new Map(jobs.flatMap((j, i) => (j.old === old && got[i] && filled(got[i]!) ? [[j.y, got[i]!] as const] : [])));
  const newer = part(false); if (!newer.size) throw new Error('NASA has no ground temperature for this month.'); const all = align(part(true), newer), list = [...all.keys()].sort((a, b) => a - b); return { list, v: list.map((y) => all.get(y)!) };
}
/** Daily weather for every NASA POWER cell that touches the box. The service answers at most 10 degrees at a time. */
async function stations(box: Box, from: string, to: string, say: Say, stop?: AbortSignal): Promise<Station[]> {
  const cut = (a: number, b: number, lo: number, hi: number) => { const m = (a + b) / 2, half = Math.max((b - a) / 2 + 0.6, 1.25), s = Math.max(lo, m - half), e = Math.min(hi, m + half), n = Math.ceil((e - s) / 9.5); return Array.from({ length: n }, (_, i) => [s + ((e - s) * i) / n, s + ((e - s) * (i + 1)) / n]); };
  const P = [['T2M_MAX', 'tmax'], ['T2M_MIN', 'tmin'], ['RH2M', 'rh'], ['WS2M', 'wind'], ['ALLSKY_SFC_SW_DWN', 'sun'], ['PRECTOTCORR', 'rain']] as const, jobs = cut(box[0], box[2], -180, 180).flatMap((x) => cut(box[1], box[3], -90, 90).flatMap((y) => P.map((p) => ({ x, y, p })))), all = new Map<string, Station>();
  const got = await pool(jobs, async ({ x, y, p }) => ({ p, j: (await (await get(`https://power.larc.nasa.gov/api/temporal/daily/regional?latitude-min=${y[0].toFixed(3)}&latitude-max=${y[1].toFixed(3)}&longitude-min=${x[0].toFixed(3)}&longitude-max=${x[1].toFixed(3)}&parameters=${p[0]}&community=AG&start=${from.replace(/-/g, '')}&end=${to.replace(/-/g, '')}&format=JSON`, stop)).json()) as { features: { geometry: { coordinates: number[] }; properties: { parameter: Record<string, Record<string, number>> } }[] } }), (d) => say(`Reading daily weather, ${d} of ${jobs.length}`), 4);
  for (const { p, j } of got) for (const f of j.features) { const [lon, lat, elev] = f.geometry.coordinates, k = `${lon},${lat}`, v = f.properties.parameter[p[0]]; let s = all.get(k); if (!s) all.set(k, (s = { lon, lat, elev: elev ?? 0, days: Object.keys(v).sort().map((d) => ({ date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, tmax: NaN, tmin: NaN, rh: NaN, wind: NaN, sun: NaN, rain: NaN })) })); s.days.forEach((d) => { const q = v[d.date.replace(/-/g, '')]; d[p[1]] = q === undefined || q <= -900 ? NaN : q; }); }
  return [...all.values()];
}

export interface Made { grid: Grid; values: Float32Array; month: number; /** What the date covers, in words. */ when: string; against?: string; years?: { year: number; value: number }[]; yearsOf?: string }
export interface Options { month: number | null; kc: number; use: number; pest: PestLimits; mask: (g: Grid) => Uint8Array; stop?: AbortSignal }
/** The last year in which this calendar month can have data. */
const latest = (m: number) => { const n = monthOf(THIS()); return m <= n.m ? n.y : n.y - 1; };
const THIS = () => { const d = new Date(); return monthNo(d.getUTCFullYear(), d.getUTCMonth() + 1); };

/** Makes one indicator for a box. `month` null means the newest month that has data. */
export async function make(id: IndId, box: Box, o: Options, say: Say): Promise<Made> {
  const { stop } = o, many = ['vhi', 'vci', 'tci', 'yield', 'drought'].includes(id), g = areaGrid(box, many ? 420 : id === 'ndvi' || id === 'evi' ? 900 : 500), mask = o.mask(g);
  const kinds: Kind[] = id === 'vhi' ? ['ndvi', 'lst'] : id === 'vci' || id === 'yield' ? ['ndvi'] : id === 'tci' ? ['lst'] : id === 'spi' ? ['rain'] : id === 'soilpct' ? ['soil'] : id === 'drought' ? ['rain', 'ndvi', 'lst', 'soil'] : id === 'irrigation' || id === 'pest' ? [] : [id];
  const day = (k: Kind, m: number) => iso(m, k === 'soil' ? 15 : 1), small = areaGrid(box, 60);
  let month = o.month ?? THIS();
  if (kinds.length) { say('Looking for the newest month'); const last = o.month === null ? 8 : 1; let i = 0; for (; i < last; i++, month--) { const ok = await Promise.all(kinds.map(async (k) => filled(await layer(k, day(k, month), small, stop)))); if (ok.every(Boolean)) break; } if (i === last) throw new Error(o.month === null ? 'NASA has no recent map for this area.' : 'NASA has no map for this month. Choose another month, or the newest one.'); }
  const { y, m } = monthOf(month), same = (from: number, to = y) => Array.from({ length: to - from + 1 }, (_, i) => from + i), averages = (list: number[], v: Float32Array[]) => list.map((year, i) => ({ year, value: stats(v[i], g, mask)?.mean ?? NaN })).filter((x) => Number.isFinite(x.value));
  const run = (k: Kind, list: number[], what: string) => pool(list, (yy) => layer(k, day(k, monthNo(yy, m)), g, stop).catch((e) => { if (stop?.aborted || yy === y) throw e; return new Float32Array(g.w * g.h).fill(NaN); }), (d) => say(`Reading ${what}, year ${d} of ${list.length}`));
  // Condition indexes compare with the whole record, also when an older year is chosen. The newest year may not have this month yet.
  const cond = async (k: 'ndvi' | 'lst') => { let list = same(2001, latest(m)), v: Float32Array[]; if (k === 'lst') ({ list, v } = await heat(m, latest(m), g, say, stop)); else v = await run(k, list, 'greenness'); const have = list.map((_, i) => i).filter((i) => filled(v[i])), at = list.indexOf(y); if (at < 0 || !filled(v[at])) throw new Error('NASA has no map for this month. Choose another month.'); return { v: condition(v[at], v, k === 'lst'), n: have.length - 1, years: averages(list, v) }; };
  const base = { grid: g, month, when: '' };

  if (id === 'ndvi' || id === 'evi' || id === 'lst' || id === 'rain') { say('Reading the map'); return { ...base, values: await layer(id, day(id, month), g, stop) }; }
  if (id === 'soil') { say('Reading the map'); return { ...base, values: await layer('soil', day('soil', month), g, stop), when: `15 ${monthName(month)}` }; }
  if (id === 'vci' || id === 'tci') { const c = await cond(id === 'vci' ? 'ndvi' : 'lst'); return { ...base, values: c.v, against: `the same month in ${c.n} other years since ${id === 'vci' ? 2001 : FIRST}`, years: c.years, yearsOf: id === 'vci' ? 'NDVI' : '°C' }; }
  if (id === 'vhi') { const a = await cond('ndvi'), b = await cond('lst'); return { ...base, values: mean([a.v, b.v]), against: `the same month in other years: greenness since 2001, heat since ${FIRST}`, years: a.years, yearsOf: 'NDVI' }; }
  if (id === 'spi') { const list = same(1981), v = await run('rain', list, 'rain'); return { ...base, values: spiGrid(v[v.length - 1], v.slice(0, -1)), against: `the same month in ${v.length - 1} years, 1981 to ${y - 1}`, years: averages(list, v), yearsOf: 'mm' }; }
  if (id === 'soilpct') { if (y < 2020) throw new Error('This needs five earlier years, and the record starts in 2015. Choose 2020 or later.'); const list = same(monthNo(2015, m) < monthNo(2015, 4) ? 2016 : 2015), v = await run('soil', list, 'soil moisture'); return { ...base, values: rank(v[v.length - 1], v.slice(0, -1), 4), when: `15 ${monthName(month)}`, against: `the same date in ${v.length - 1} years since ${list[0]}`, years: averages(list, v), yearsOf: 'm³/m³' }; }
  if (id === 'yield') {
    if (y < 2011) throw new Error('This needs ten earlier years. Choose 2011 or later.');
    const list = same(y - 10), jobs = list.flatMap((yy) => [2, 1, 0].map((b) => monthNo(yy, m) - b)), v = await pool(jobs, (n) => layer('ndvi', iso(n), g, stop).catch((e) => { if (stop?.aborted) throw e; return new Float32Array(g.w * g.h).fill(NaN); }), (d) => say(`Reading greenness, month ${d} of ${jobs.length}`)), season = list.map((_, i) => meanOf(v.slice(i * 3, i * 3 + 3), 2));
    return { ...base, values: share(season[10], meanOf(season.slice(0, 10), 7)), when: `${monthName(month - 2)} to ${monthName(month)}`, against: `the same three months in ${y - 10} to ${y - 1}`, years: averages(list, season), yearsOf: 'NDVI' };
  }
  if (id === 'drought') {
    if (y < 2020) throw new Error('This needs five earlier years of soil moisture. Choose 2020 or later.');
    const a = await cond('ndvi'), b = await cond('lst'), rl = same(1981), r = await run('rain', rl, 'rain'), sl = same(m < 4 ? 2016 : 2015), s = await run('soil', sl, 'soil moisture');
    return { ...base, values: mean([mean([a.v, b.v]), rank(s[s.length - 1], s.slice(0, -1), 4), rank(r[r.length - 1], r.slice(0, -1), 20)]), against: `the same month in earlier years (greenness since 2001, heat since 2012, soil since ${sl[0]}, rain since 1981)` };
  }
  // Weather layers: a full month when one is chosen, else the 30 days that end five days ago.
  const now = Date.now() - 5 * 864e5, d = (t: number) => new Date(t).toISOString().slice(0, 10); let to = o.month === null ? d(now) : iso(month, daysIn(month)), from = o.month === null ? d(now - 29 * 864e5) : iso(month); if (from > d(now)) throw new Error('This month has no weather data yet. Choose an earlier one.'); if (to > d(now)) to = d(now);
  const st = await stations(box, from, to, say, stop), v = spread(st.map((s) => ({ lon: s.lon, lat: s.lat, v: id === 'irrigation' ? waterNeed(s, o.kc, o.use) : pestDays(s, o.pest) })), g); if (!filled(v)) throw new Error('The weather data for these days has gaps. Choose an earlier month.');
  return { ...base, values: v, month: monthNo(+to.slice(0, 4), +to.slice(5, 7)), when: `${from} to ${to}` };
}
/** Average of one layer over the area for the same month in every year since 2000 or 2001. */
export async function history(id: 'ndvi' | 'evi' | 'lst', month: number, box: Box, o: Options, say: Say) { const g = areaGrid(box, 200), mask = o.mask(g), { m } = monthOf(month), y = latest(m), list = Array.from({ length: y - 2000 }, (_, i) => 2001 + i); if (id === 'lst') { const h = await heat(m, y, g, say, o.stop); return h.list.map((year, i) => ({ year, value: stats(h.v[i], g, mask)?.mean ?? NaN })).filter((x) => Number.isFinite(x.value)); }
  const v = await pool(list, (yy) => layer(id, iso(monthNo(yy, m)), g, o.stop).catch(() => null), (d) => say(`Reading year ${d} of ${list.length}`)); return list.map((year, i) => ({ year, value: v[i] ? stats(v[i]!, g, mask)?.mean ?? NaN : NaN })).filter((x) => Number.isFinite(x.value)); }
