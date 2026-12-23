// Map layers for FPro GIS: colours to values, plant and drought indexes for every cell, averages by area. Pure functions.
// VCI, TCI and VHI: Kogan 1995. SPI: McKee, Doesken & Kleist 1993. Irrigation need: FAO-56 reference crop water use less usable rain.
import type { Grid } from './landcover';
import { et0, percentile, spi } from './drought';

export type Level = 'province' | 'division' | 'district' | 'tehsil';
export type IndId = 'ndvi' | 'evi' | 'vhi' | 'vci' | 'tci' | 'lst' | 'rain' | 'spi' | 'soil' | 'soilpct' | 'irrigation' | 'drought' | 'pest' | 'yield';
export interface Ind { id: IndId; name: string; unit: string; group: 'Crops and plants' | 'Rain and drought' | 'Water and weather'; lo: number; hi: number; digits: number; scheme: string; flip?: boolean; about: string; formula: string; source: string; since: number }
const MODIS = 'MODIS Terra monthly NDVI and EVI, NASA GIBS', VIIRS = 'VIIRS monthly land surface temperature (Suomi NPP 2012 to 2017, NOAA-20 from 2018), NASA GIBS', RAIN = 'MERRA-2 monthly rain (corrected with gauges), NASA GIBS', SMAP = 'SMAP Level 4 root zone soil moisture, NASA GIBS', POWER = 'NASA POWER daily weather (MERRA-2 and GEOS)';
export const INDS: Ind[] = [
  { id: 'ndvi', name: 'NDVI, greenness', unit: '', group: 'Crops and plants', lo: 0, hi: 0.8, digits: 2, scheme: 'rdylgn', about: 'How green the land is. Bare soil and towns are near 0.1, full crops are above 0.5.', formula: 'NDVI = (NIR - Red) / (NIR + Red)', source: MODIS, since: 2000 },
  { id: 'evi', name: 'EVI, greenness in dense crops', unit: '', group: 'Crops and plants', lo: 0, hi: 0.6, digits: 2, scheme: 'rdylgn', about: 'Like NDVI, but it keeps rising where plants are dense.', formula: 'EVI = 2.5 (NIR - Red) / (NIR + 6 Red - 7.5 Blue + 1)', source: MODIS, since: 2000 },
  { id: 'vhi', name: 'VHI, vegetation health', unit: 'of 100', group: 'Crops and plants', lo: 0, hi: 100, digits: 0, scheme: 'rdylgn', about: 'Greenness and heat together, against the same month in other years. Below 40 means stress.', formula: 'VHI = 0.5 VCI + 0.5 TCI', source: `${MODIS}; ${VIIRS}`, since: 2012 },
  { id: 'vci', name: 'VCI, greenness against other years', unit: 'of 100', group: 'Crops and plants', lo: 0, hi: 100, digits: 0, scheme: 'rdylgn', about: '0 is the least green this month has been since 2001, 100 the greenest.', formula: 'VCI = 100 (NDVI - lowest) / (highest - lowest)', source: MODIS, since: 2001 },
  { id: 'tci', name: 'TCI, heat against other years', unit: 'of 100', group: 'Crops and plants', lo: 0, hi: 100, digits: 0, scheme: 'rdylgn', about: '0 is the hottest this month has been since 2012, 100 the coolest.', formula: 'TCI = 100 (highest LST - LST) / (highest - lowest)', source: VIIRS, since: 2012 },
  { id: 'yield', name: 'Yield index, season greenness', unit: '% of usual', group: 'Crops and plants', lo: 70, hi: 130, digits: 0, scheme: 'rdylgn', about: 'Greenness of the last three months as a share of the ten years before. It follows yield loosely and is not a forecast in tonnes.', formula: 'Index = 100 × mean NDVI of 3 months / mean of the same months in the 10 years before', source: MODIS, since: 2011 },
  { id: 'spi', name: 'SPI-1, rain against other years (30 days)', unit: '', group: 'Rain and drought', lo: -2, hi: 2, digits: 2, scheme: 'rdwhbu', about: 'Rain of the month against the same month since 1981. Below -1 is dry, above 1 is wet.', formula: 'SPI: gamma distribution fitted to the same month of every year, turned into a standard normal value', source: RAIN, since: 1981 },
  { id: 'drought', name: 'Drought index, combined', unit: 'of 100', group: 'Rain and drought', lo: 0, hi: 100, digits: 0, scheme: 'rdylgn', about: 'Average of vegetation health, soil moisture rank and rain rank. 0 is the driest, 100 the best.', formula: 'Index = (VHI + soil moisture percentile + rain percentile) / 3', source: `${MODIS}; ${VIIRS}; ${SMAP}; ${RAIN}`, since: 2020 },
  { id: 'rain', name: 'Rain in the month', unit: 'mm', group: 'Rain and drought', lo: 0, hi: 250, digits: 0, scheme: 'blues', about: 'Total rain of the month from a weather model corrected with rain gauges.', formula: 'Rain = average rate × seconds in the month', source: RAIN, since: 1981 },
  { id: 'soilpct', name: 'Soil moisture percentile', unit: 'of 100', group: 'Water and weather', lo: 0, hi: 100, digits: 0, scheme: 'rdylgn', about: 'Root zone moisture ranked against the same date since 2015. 0 is the driest of those years.', formula: 'Percentile = 100 × earlier years at or below this one / number of earlier years', source: SMAP, since: 2020 },
  { id: 'soil', name: 'Soil moisture, root zone', unit: 'm³/m³', group: 'Water and weather', lo: 0, hi: 0.45, digits: 2, scheme: 'blues', about: 'Water in the top metre of soil, as a share of its volume.', formula: 'Volumetric water content, 0 to 100 cm', source: SMAP, since: 2015 },
  { id: 'irrigation', name: 'Irrigation need', unit: 'mm', group: 'Water and weather', lo: 0, hi: 200, digits: 0, scheme: 'ylorbr', about: 'Water a crop needed in the month beyond the rain it could use.', formula: 'Need = Kc × ΣET0 - usable share × Σrain, not below 0', source: POWER, since: 2001 },
  { id: 'lst', name: 'Land surface temperature, day', unit: '°C', group: 'Water and weather', lo: 10, hi: 55, digits: 1, scheme: 'inferno', about: 'How hot the ground itself is in the early afternoon. It runs hotter than the air.', formula: 'LST in kelvin - 273.15', source: VIIRS, since: 2012 },
  { id: 'pest', name: 'Pest weather days', unit: '% of days', group: 'Water and weather', lo: 0, hi: 100, digits: 0, scheme: 'ylorbr', about: 'Share of days warm and humid enough for many pests, by the limits you set. It says nothing about which pest is present.', formula: 'Share of days with average temperature and humidity inside the limits', source: POWER, since: 2001 },
];
export const ind = (id: IndId) => INDS.find((i) => i.id === id)!;

/** Colour schemes, low to high. The ColorBrewer and matplotlib ones carry their published colours. */
export const SCHEMES: { id: string; name: string; colors: string[] }[] = [
  { id: 'viridis', name: 'Viridis', colors: ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'] }, { id: 'plasma', name: 'Plasma', colors: ['#0d0887', '#7e03a8', '#cc4778', '#f89540', '#f0f921'] }, { id: 'inferno', name: 'Inferno', colors: ['#000004', '#57106e', '#bc3754', '#f98e09', '#fcffa4'] },
  { id: 'rdylgn', name: 'Red, yellow, green', colors: ['#d7191c', '#fdae61', '#ffffbf', '#a6d96a', '#1a9641'] }, { id: 'spectral', name: 'Spectral', colors: ['#d7191c', '#fdae61', '#ffffbf', '#abdda4', '#2b83ba'] }, { id: 'rdwhbu', name: 'Red, white, blue', colors: ['#ca0020', '#f4a582', '#f7f7f7', '#92c5de', '#0571b0'] },
  { id: 'greens', name: 'Greens', colors: ['#edf8e9', '#bae4b3', '#74c476', '#31a354', '#006d2c'] }, { id: 'blues', name: 'Blues', colors: ['#eff3ff', '#bdd7e7', '#6baed6', '#3182bd', '#08519c'] }, { id: 'ylorbr', name: 'Yellow, orange, brown', colors: ['#ffffd4', '#fed98e', '#fe9929', '#d95f0e', '#993404'] }, { id: 'grey', name: 'Greyscale', colors: ['#111111', '#4d4d4d', '#8c8c8c', '#cccccc', '#ffffff'] },
];
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function ramp(colors: string[], flip = false): (t: number) => [number, number, number] {
  const c = (flip ? [...colors].reverse() : colors).map(rgb), n = c.length - 1;
  return (t) => { const x = Math.max(0, Math.min(1, t)) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i; return [0, 1, 2].map((k) => Math.round(c[i][k] + (c[i + 1][k] - c[i][k]) * f)) as [number, number, number]; };
}

/** Turns a NASA map picture back into numbers with its published colour table. Clear pixels and unknown colours become NaN. */
export function decode(px: Uint8ClampedArray, table: Map<number, number>): { values: Float32Array; unknown: number } {
  const values = new Float32Array(px.length / 4).fill(NaN); let unknown = 0;
  for (let i = 0; i < values.length; i++) { if (px[i * 4 + 3] < 250) continue; const v = table.get((px[i * 4] << 16) | (px[i * 4 + 1] << 8) | px[i * 4 + 2]); if (v === undefined) unknown++; else values[i] = v; }
  return { values, unknown };
}
/** 0 where `now` is the lowest of the years, 100 where it is the highest. Needs 10 years in a cell. */
export function condition(now: Float32Array, years: Float32Array[], flip = false): Float32Array {
  return now.map((v, i) => { let lo = v, hi = v, n = 0; for (const y of years) if (y[i] === y[i]) { n++; if (y[i] < lo) lo = y[i]; if (y[i] > hi) hi = y[i]; } if (!(v === v) || n < 10 || hi - lo < 1e-3) return NaN; const c = ((v - lo) / (hi - lo)) * 100; return flip ? 100 - c : c; });
}
export const rank = (now: Float32Array, before: Float32Array[], least = 5): Float32Array => now.map((v, i) => { if (!(v === v)) return NaN; const h = before.map((b) => b[i]).filter(Number.isFinite); return h.length < least ? NaN : percentile(h, v); });
export const spiGrid = (now: Float32Array, before: Float32Array[]): Float32Array => { const seen = new Map<string, number>(); return now.map((v, i) => { if (!(v === v)) return NaN; const h = before.map((b) => b[i]).filter(Number.isFinite), k = `${v}|${h.join()}`; let s = seen.get(k); if (s === undefined) { s = spi(h, v) ?? NaN; seen.set(k, s); } return s; }); };
/** Lines up an older satellite with a newer one: adds, in each cell, their average difference over the years both were flying. */
export function align(older: Map<number, Float32Array>, newer: Map<number, Float32Array>): Map<number, Float32Array> {
  const size = [...newer.values()][0].length, gap = new Float32Array(size), n = new Float32Array(size), out = new Map<number, Float32Array>();
  for (const [y, a] of older) { const b = newer.get(y); if (b) for (let i = 0; i < size; i++) if (a[i] === a[i] && b[i] === b[i]) { gap[i] += b[i] - a[i]; n[i]++; } }
  for (const [y, a] of older) if (!newer.has(y)) out.set(y, a.map((v, i) => (n[i] >= 3 ? v + gap[i] / n[i] : NaN))); for (const [y, b] of newer) out.set(y, b); return out;
}
/** Cell by cell mean. A cell stays empty when any layer is empty, so every cell means the same thing. */
export const mean = (list: Float32Array[]): Float32Array => list[0].map((_, i) => { let s = 0; for (const l of list) s += l[i]; return s / list.length; });
/** Mean that skips empty layers but needs at least `least` of them. */
export const meanOf = (list: Float32Array[], least: number): Float32Array => list[0].map((_, i) => { let s = 0, n = 0; for (const l of list) if (l[i] === l[i]) { s += l[i]; n++; } return n >= least ? s / n : NaN; });
export const share = (a: Float32Array, b: Float32Array): Float32Array => a.map((v, i) => (b[i] > 0.05 ? (v / b[i]) * 100 : NaN));

export interface Station { lon: number; lat: number; elev: number; days: { date: string; tmax: number; tmin: number; rh: number; wind: number; sun: number; rain: number }[] }
export interface PestLimits { low: number; high: number; rh: number }
/** Water need of each weather cell over its days, in mm. Days with a gap are left out and the total is scaled up. */
export function waterNeed(s: Station, kc: number, use: number): number { const ok = s.days.filter((d) => [d.tmax, d.tmin, d.rh, d.wind, d.rain].every(Number.isFinite)); if (ok.length < s.days.length * 0.8 || !ok.length) return NaN; const k = s.days.length / ok.length; return Math.max(0, k * (kc * ok.reduce((t, d) => t + et0(d, s.lat, s.elev), 0) - (use / 100) * ok.reduce((t, d) => t + d.rain, 0))); }
export function pestDays(s: Station, p: PestLimits): number { const ok = s.days.filter((d) => [d.tmax, d.tmin, d.rh].every(Number.isFinite)); return ok.length < s.days.length * 0.8 || !ok.length ? NaN : (ok.filter((d) => { const t = (d.tmax + d.tmin) / 2; return t >= p.low && t <= p.high && d.rh >= p.rh; }).length / ok.length) * 100; }
/** Spreads point values over a grid by bilinear interpolation between the four weather cells around each point. */
export function spread(pts: { lon: number; lat: number; v: number }[], g: Grid): Float32Array {
  const xs = [...new Set(pts.map((p) => p.lon))].sort((a, b) => a - b), ys = [...new Set(pts.map((p) => p.lat))].sort((a, b) => a - b), at = new Map(pts.map((p) => [`${p.lon},${p.lat}`, p.v])), out = new Float32Array(g.w * g.h).fill(NaN), [w, s, e, n] = g.box;
  const find = (a: number[], v: number): [number, number, number] => { if (v <= a[0]) return [0, 0, 0]; if (v >= a[a.length - 1]) return [a.length - 1, a.length - 1, 0]; let i = 0; while (a[i + 1] < v) i++; return [i, i + 1, (v - a[i]) / (a[i + 1] - a[i])]; };
  for (let y = 0; y < g.h; y++) { const [y0, y1, fy] = find(ys, n - ((y + 0.5) * (n - s)) / g.h); for (let x = 0; x < g.w; x++) { const [x0, x1, fx] = find(xs, w + ((x + 0.5) * (e - w)) / g.w); let sum = 0, wt = 0; for (const [i, j, k] of [[x0, y0, (1 - fx) * (1 - fy)], [x1, y0, fx * (1 - fy)], [x0, y1, (1 - fx) * fy], [x1, y1, fx * fy]]) { const v = at.get(`${xs[i]},${ys[j]}`); if (v !== undefined && v === v && k > 0) { sum += v * k; wt += k; } } if (wt > 0) out[y * g.w + x] = sum / wt; } }
  return out;
}

export interface Stats { mean: number; min: number; max: number; share: number }
/** Average weighted by true cell area, with the lowest, the highest and the share of the area that has data. */
export function stats(v: Float32Array, g: Grid, mask?: Uint8Array): Stats | null {
  const [, s, , n] = g.box; let sum = 0, wt = 0, all = 0, min = Infinity, max = -Infinity;
  for (let y = 0; y < g.h; y++) { const k = Math.cos(((n - ((y + 0.5) * (n - s)) / g.h) * Math.PI) / 180); for (let x = 0; x < g.w; x++) { const i = y * g.w + x; if (mask && !mask[i]) continue; all += k; const q = v[i]; if (q !== q) continue; sum += q * k; wt += k; if (q < min) min = q; if (q > max) max = q; } }
  return wt ? { mean: sum / wt, min, max, share: wt / all } : null;
}
/** Months are counted from year 0, so adding one always gives the next month. */
export const monthNo = (y: number, m: number) => y * 12 + m - 1;
export const monthOf = (n: number) => ({ y: Math.floor(n / 12), m: (n % 12) + 1 });
export const iso = (n: number, d = 1) => { const { y, m } = monthOf(n); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
export const daysIn = (n: number) => { const { y, m } = monthOf(n); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const monthName = (n: number) => { const { y, m } = monthOf(n); return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}`; };
/** Row of a grid that is even in latitude, for each row of a picture that is even in Web Mercator. Keeps large areas in their true place on the map. */
export function mercatorRows(h: number, south: number, north: number): Int32Array { const m = (l: number) => Math.log(Math.tan(Math.PI / 4 + (l * Math.PI) / 360)), a = m(north), b = m(south); return Int32Array.from({ length: h }, (_, y) => { const lat = ((2 * Math.atan(Math.exp(a + ((y + 0.5) / h) * (b - a))) - Math.PI / 2) * 180) / Math.PI; return Math.max(0, Math.min(h - 1, Math.floor(((north - lat) / (north - south)) * h))); }); }
