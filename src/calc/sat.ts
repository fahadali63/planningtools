// Satellite monitoring: products, dates, combining images, colours, correlation, and placing radar images on the map. Pure functions.
import type { Grid } from './landcover';
import { nd } from './landcover';
import { iso, monthName, monthNo, monthOf } from './indicators';

export type SourceId = 's2' | 's1' | 'modis' | 'rain' | 'dem' | 'water' | 'forest' | 'people' | 'corr';
export type ProductId = 'rgb' | 'false' | 'ndvi' | 'evi' | 'ndwi' | 'ndbi' | 'cover' | 'vv' | 'vh' | 'mndvi' | 'mevi' | 'mlst' | 'mrain' | 'height' | 'slope' | 'shade' | 'occurrence' | 'seasonality' | 'recurrence' | 'change' | 'treecover2000' | 'lossyear' | 'gain' | 'people' | 'cndvi' | 'cevi' | 'cndwi' | 'cndbi';
export interface Product { id: ProductId; source: SourceId; name: string; unit: string; lo: number; hi: number; digits: number; scheme: string; /** Works with dates. */ dated?: boolean; about: string; formula: string }
export const SOURCES: { id: SourceId; name: string; detail: string; since?: number; credit: string }[] = [
  { id: 's2', name: 'Sentinel-2 images', detail: '10 m', since: 2017, credit: 'Contains modified Copernicus Sentinel data (Sentinel-2 L2A, Amazon open data)' },
  { id: 's1', name: 'Sentinel-1 radar', detail: '10 m, sees through cloud', since: 2015, credit: 'Contains modified Copernicus Sentinel data (Sentinel-1 GRD, Amazon open data)' },
  { id: 'modis', name: 'Greenness and ground temperature', detail: '1 km, every month', since: 2000, credit: 'MODIS Terra and VIIRS monthly maps, NASA EOSDIS GIBS' },
  { id: 'rain', name: 'Rainfall', detail: 'about 50 km, every month', since: 1981, credit: 'MERRA-2 monthly rain corrected with gauges, NASA EOSDIS GIBS' },
  { id: 'dem', name: 'Heights', detail: '30 m', credit: 'Terrain Tiles (SRTM and others), Mapzen and Amazon open data' },
  { id: 'water', name: 'Water bodies, 1984 to 2021', detail: '30 m', credit: 'Source: EC JRC/Google. Pekel et al. 2016, Global Surface Water 1.4' },
  { id: 'forest', name: 'Forest change, 2000 to 2025', detail: '30 m', credit: 'Hansen et al. 2013, Global Forest Change 1.13, University of Maryland, CC BY 4.0' },
  { id: 'people', name: 'Population', detail: '30 m', credit: 'High Resolution Settlement Layer 1.5, Meta and CIESIN Columbia University, CC BY 4.0' },
  { id: 'corr', name: 'Link between greenness, water or buildings and heat', detail: '1 km', since: 2017, credit: 'Sentinel-2 (Copernicus), MODIS and VIIRS (NASA EOSDIS GIBS)' },
];
const idx = (id: ProductId, source: SourceId, name: string, scheme: string, about: string, formula: string, lo: number, hi: number): Product => ({ id, source, name, unit: '', lo, hi, digits: 2, scheme, dated: true, about, formula });
export const PRODUCTS: Product[] = [
  { id: 'rgb', source: 's2', name: 'Natural colour', unit: '', lo: 0, hi: 0.3, digits: 2, scheme: 'grey', dated: true, about: 'The ground as the eye sees it.', formula: 'Red, green and blue bands' },
  { id: 'false', source: 's2', name: 'False colour, plants in red', unit: '', lo: 0, hi: 0.4, digits: 2, scheme: 'grey', dated: true, about: 'Plants show bright red, towns grey and water dark.', formula: 'Near infrared, red and green bands' },
  idx('ndvi', 's2', 'NDVI, greenness', 'rdylgn', 'Bare soil and towns are near 0.1, full crops are above 0.5.', 'NDVI = (NIR - Red) / (NIR + Red)', 0, 0.8),
  idx('evi', 's2', 'EVI, greenness in dense crops', 'rdylgn', 'Like NDVI, but it keeps rising where plants are dense.', 'EVI = 2.5 (NIR - Red) / (NIR + 6 Red - 7.5 Blue + 1)', 0, 0.7),
  idx('ndwi', 's2', 'NDWI, open water', 'blues', 'Open water is usually above 0.', 'NDWI = (Green - NIR) / (Green + NIR)', -0.6, 0.4),
  idx('ndbi', 's2', 'NDBI, built-up land', 'ylorbr', 'Higher over buildings, roads and also bare dry soil.', 'NDBI = (SWIR - NIR) / (SWIR + NIR)', -0.4, 0.3),
  { id: 'cover', source: 's2', name: 'Land cover, 2021', unit: '', lo: 1, hi: 8, digits: 0, scheme: 'grey', about: 'Ready land cover map by ESA. For other years or your own classes use the LULC Generator.', formula: 'ESA WorldCover 2021 grouped into planning classes' },
  { id: 'vv', source: 's1', name: 'VV, surface roughness', unit: 'dB', lo: -20, hi: 0, digits: 1, scheme: 'grey', dated: true, about: 'Smooth water is dark, buildings are very bright. It works at night and through cloud.', formula: 'Backscatter (dB) = 10 log10(DN² / A²)' },
  { id: 'vh', source: 's1', name: 'VH, plants and trees', unit: 'dB', lo: -28, hi: -8, digits: 1, scheme: 'grey', dated: true, about: 'Rises with crop and tree volume. Water is darkest.', formula: 'Backscatter (dB) = 10 log10(DN² / A²)' },
  idx('mndvi', 'modis', 'NDVI, greenness', 'rdylgn', 'Greenness for large areas and long periods.', 'NDVI = (NIR - Red) / (NIR + Red)', 0, 0.8),
  idx('mevi', 'modis', 'EVI, greenness in dense crops', 'rdylgn', 'Like NDVI, but it keeps rising where plants are dense.', 'EVI = 2.5 (NIR - Red) / (NIR + 6 Red - 7.5 Blue + 1)', 0, 0.6),
  { id: 'mlst', source: 'modis', name: 'Land surface temperature, day', unit: '°C', lo: 10, hi: 55, digits: 1, scheme: 'inferno', dated: true, about: 'How hot the ground is in the early afternoon. It runs hotter than the air. From 2012.', formula: 'LST in kelvin - 273.15' },
  { id: 'mrain', source: 'rain', name: 'Total rainfall', unit: 'mm', lo: 0, hi: 400, digits: 0, scheme: 'blues', dated: true, about: 'Rain added up over the months you choose.', formula: 'Rain = sum of (average rate × seconds in the month)' },
  { id: 'height', source: 'dem', name: 'Height above sea level', unit: 'm', lo: 0, hi: 3000, digits: 0, scheme: 'viridis', about: 'Ground height.', formula: 'Height as published' },
  { id: 'slope', source: 'dem', name: 'Slope', unit: '°', lo: 0, hi: 30, digits: 1, scheme: 'ylorbr', about: 'How steep the ground is.', formula: 'Slope = atan √((dz/dx)² + (dz/dy)²), Horn 1981' },
  { id: 'shade', source: 'dem', name: 'Hillshade', unit: '', lo: 0, hi: 255, digits: 0, scheme: 'grey', about: 'Relief lit from the north-west.', formula: 'Light from 315°, 45° above the horizon' },
  { id: 'occurrence', source: 'water', name: 'How often there was water', unit: '% of time', lo: 0, hi: 100, digits: 0, scheme: 'blues', about: '100 is always water, low values are floods or ponds that come and go. Dry land is left empty.', formula: 'Share of clear images with water, 1984 to 2021' },
  { id: 'seasonality', source: 'water', name: 'Months with water in 2021', unit: 'months', lo: 0, hi: 12, digits: 0, scheme: 'blues', about: '12 is permanent water.', formula: 'Number of months with water in 2021' },
  { id: 'recurrence', source: 'water', name: 'How often water returns', unit: '% of years', lo: 0, hi: 100, digits: 0, scheme: 'blues', about: 'Share of years in which water came back.', formula: 'Share of years with water, 1984 to 2021' },
  { id: 'change', source: 'water', name: 'Change in water', unit: '%', lo: -100, hi: 100, digits: 0, scheme: 'rdwhbu', about: 'Red lost water, blue gained water, between 1984 to 1999 and 2000 to 2021.', formula: 'Change in water occurrence between the two periods' },
  { id: 'treecover2000', source: 'forest', name: 'Tree cover in 2000', unit: '%', lo: 0, hi: 100, digits: 0, scheme: 'greens', about: 'Share of each cell under trees taller than 5 m.', formula: 'Tree canopy cover in 2000' },
  { id: 'lossyear', source: 'forest', name: 'Year of tree loss', unit: '', lo: 2001, hi: 2025, digits: 0, scheme: 'plasma', about: 'The year in which the trees of a cell were lost. Cells without loss are left empty.', formula: 'Year of the stand-replacing disturbance' },
  { id: 'gain', source: 'forest', name: 'Tree gain, 2000 to 2012', unit: '', lo: 0, hi: 1, digits: 0, scheme: 'greens', about: 'Cells that grew into forest. The producer has not updated this layer since 2012.', formula: '1 where forest was gained' },
  { id: 'people', source: 'people', name: 'People per hectare', unit: 'per ha', lo: 0, hi: 300, digits: 1, scheme: 'ylorbr', about: 'Census totals placed on the buildings seen in satellite images.', formula: 'Density = people in the cell / area of the cell' },
  idx('cndvi', 'corr', 'NDVI with ground temperature', 'rdwhbu', 'Blue: hot when green. Red: cooler when green.', 'r = Pearson correlation of the monthly values of each cell', -1, 1),
  idx('cevi', 'corr', 'EVI with ground temperature', 'rdwhbu', 'Blue: hot when green. Red: cooler when green.', 'r = Pearson correlation of the monthly values of each cell', -1, 1),
  idx('cndwi', 'corr', 'NDWI with ground temperature', 'rdwhbu', 'Red: cooler when wetter. Blue: hotter when wetter.', 'r = Pearson correlation of the monthly values of each cell', -1, 1),
  idx('cndbi', 'corr', 'NDBI with ground temperature', 'rdwhbu', 'Blue: hotter when the built-up or bare signal rises.', 'r = Pearson correlation of the monthly values of each cell', -1, 1),
];
export const product = (id: ProductId) => PRODUCTS.find((p) => p.id === id)!;

// ------------------------------------------------------------------ dates
export const SEASONS: { id: string; name: string; months: number[] }[] = [{ id: 'all', name: 'All months', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }, { id: 'winter', name: 'Winter, Dec to Feb', months: [12, 1, 2] }, { id: 'spring', name: 'Spring, Mar to May', months: [3, 4, 5] }, { id: 'summer', name: 'Summer, Jun to Aug', months: [6, 7, 8] }, { id: 'autumn', name: 'Autumn, Sep to Nov', months: [9, 10, 11] }];
export interface Span { from: string; to: string }
const no = (d: string) => monthNo(+d.slice(0, 4), +d.slice(5, 7));
/** The months of a period that are in the chosen seasons, as month numbers. */
export function monthsIn({ from, to }: Span, months: number[]): number[] { const out: number[] = []; for (let n = no(from); n <= no(to); n++) if (months.includes(monthOf(n).m)) out.push(n); return out; }
/** Cuts a period into months, seasons of three months or years. Parts without a chosen month are left out. */
export function parts(s: Span, step: 'month' | 'season' | 'year', months: number[]): (Span & { label: string })[] {
  const out: (Span & { label: string })[] = [], last = no(s.to);
  for (let n = no(s.from); n <= last;) {
    const { y, m } = monthOf(n), next = step === 'month' ? n + 1 : step === 'year' ? monthNo(y + 1, 1) : n + 3 - (m % 3), end = Math.min(next - 1, last), day = new Date(Date.UTC(monthOf(end).y, monthOf(end).m, 0)).getUTCDate();
    const p = { from: n === no(s.from) ? s.from : iso(n), to: end === last ? s.to : iso(end, day) };
    if (monthsIn(p, months).length) out.push({ ...p, label: step === 'year' ? String(y) : step === 'month' || end === n ? `${monthName(n).slice(0, 3)} ${y}` : `${monthName(n).slice(0, 3)} to ${monthName(end).slice(0, 3)} ${monthOf(end).y}` }); n = next;
  }
  return out;
}

// ------------------------------------------------------------------ values
export const index = (id: 'ndvi' | 'evi' | 'ndwi' | 'ndbi', b: { blue: number; green: number; red: number; nir: number; swir: number }): number => { const v = id === 'ndvi' ? nd(b.nir, b.red) : id === 'ndwi' ? nd(b.green, b.nir) : id === 'ndbi' ? nd(b.swir, b.nir) : (2.5 * (b.nir - b.red)) / (b.nir + 6 * b.red - 7.5 * b.blue + 1); return v >= -1 && v <= 1 ? v : NaN; };
/** One value for each cell from many images: the middle value or the average. Empty cells are skipped. */
export function combine(stack: Float32Array[], how: 'median' | 'mean'): Float32Array {
  const n = stack[0].length, out = new Float32Array(n), v: number[] = [];
  for (let i = 0; i < n; i++) { v.length = 0; for (const s of stack) if (s[i] === s[i]) v.push(s[i]); if (!v.length) { out[i] = NaN; continue; } if (how === 'mean') out[i] = v.reduce((a, b) => a + b, 0) / v.length; else { v.sort((a, b) => a - b); const m = v.length >> 1; out[i] = v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; } }
  return out;
}
/** Colour limits that keep the middle `percent` of the values, from at most 50,000 cells. */
export function stretch(values: Float32Array, percent: number): [number, number] | null {
  const step = Math.max(1, Math.floor(values.length / 50000)), v: number[] = []; for (let i = 0; i < values.length; i += step) if (values[i] === values[i]) v.push(values[i]); if (!v.length) return null;
  v.sort((a, b) => a - b); const cut = (100 - percent) / 200, at = (q: number) => v[Math.min(v.length - 1, Math.max(0, Math.round(q * (v.length - 1))))], lo = at(cut), hi = at(1 - cut); return hi > lo ? [lo, hi] : [lo - 0.5, lo + 0.5];
}
/** Correlation over time between two series of maps, for each cell with at least `least` pairs. */
export function correlate(a: Float32Array[], b: Float32Array[], least = 6): Float32Array {
  return a[0].map((_, i) => { let n = 0, x = 0, y = 0, xx = 0, yy = 0, xy = 0; for (let k = 0; k < a.length; k++) { const p = a[k][i], q = b[k][i]; if (p !== p || q !== q) continue; n++; x += p; y += q; xx += p * p; yy += q * q; xy += p * q; } const d = (n * xx - x * x) * (n * yy - y * y); return n < least || d <= 1e-12 ? NaN : Math.max(-1, Math.min(1, (n * xy - x * y) / Math.sqrt(d))); });
}

// ------------------------------------------------------------------ files in 10 degree tiles
/** Upper left corners of the 10 degree tiles that a box touches. */
export function tiles10([w, s, e, n]: Grid['box']): { lon: number; lat: number }[] { const out: { lon: number; lat: number }[] = []; for (let lat = Math.ceil(n / 10) * 10; lat > s; lat -= 10) for (let lon = Math.floor(w / 10) * 10; lon < e; lon += 10) out.push({ lon, lat }); return out; }
const side = (v: number, p: string, m: string, len = 0) => `${String(Math.abs(v)).padStart(len, '0')}${v < 0 ? m : p}`;
export const waterUrl = (k: string, t: { lon: number; lat: number }) => `https://storage.googleapis.com/global-surface-water/downloads2021/${k}/${k}_${side(t.lon, 'E', 'W')}_${side(t.lat, 'N', 'S')}v1_4_2021.tif`;
export const forestUrl = (k: string, t: { lon: number; lat: number }) => `https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/Hansen_GFC-2025-v1.13_${k}_${side(t.lat, 'N', 'S', 2)}_${side(t.lon, 'E', 'W', 3)}.tif`;
/** Turns the stored number into the value people read. NaN is empty. */
export function plain(id: ProductId, v: number): number {
  switch (id) { case 'occurrence': case 'recurrence': return v > 0 && v <= 100 ? v : NaN; case 'seasonality': return v > 0 && v <= 12 ? v : NaN; case 'change': return v <= 200 ? v - 100 : NaN; case 'treecover2000': return v <= 100 ? v : NaN; case 'lossyear': return v > 0 ? 2000 + v : NaN; case 'gain': return v === 1 ? 1 : NaN; default: return v; }
}

// ------------------------------------------------------------------ radar
export interface Pass { id: string; path: string; sat: string; start: number; orbit: string; morning: boolean }
/** Radar images of one day that were taken near 6 in the morning or evening local time at this longitude, which is when Sentinel-1 passes. */
export function nearPasses(paths: string[], lon: number): Pass[] {
  return paths.flatMap((path) => {
    const id = path.replace(/\/$/, '').split('/').pop()!, m = /^(S1[A-D])_IW_GRDH_1SDV_(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)_\w+?_(\d{6})_/.exec(id); if (!m) return [];
    const start = Date.UTC(+m[2], +m[3] - 1, +m[4], +m[5], +m[6], +m[7]) / 1000, local = (((start / 3600 + lon / 15) % 24) + 24) % 24, morning = Math.abs(local - 6) < 1; return morning || Math.abs(local - 18) < 1 ? [{ id, path: path.replace(/\/$/, ''), sat: m[1], start, orbit: m[8], morning }] : [];
  });
}
const DEG_PER_S = 0.0598, DRIFT = 0.265;
/** From one image of a pass whose place is known: when the satellite reaches a latitude, and about which longitude it is over then. */
export function reach(p: Pass, centre: { lon: number; lat: number }, lat: number) { const d = lat - centre.lat, dir = p.morning ? -1 : 1; return { start: p.start + (d / DEG_PER_S) * dir, lon: centre.lon - dir * DRIFT * d }; }

export interface Mesh { rows: number; cols: number; line: Float64Array; pixel: Float64Array; lon: Float64Array; lat: Float64Array }
/** The control points of a radar image, from its annotation file. */
export function readMesh(xml: string): Mesh {
  const get = (b: string, k: string) => Number(new RegExp(`<${k}>([^<]+)<`).exec(b)?.[1]), pts = [...xml.matchAll(/<geolocationGridPoint>([\s\S]*?)<\/geolocationGridPoint>/g)].map((m) => ({ line: get(m[1], 'line'), pixel: get(m[1], 'pixel'), lon: get(m[1], 'longitude'), lat: get(m[1], 'latitude') }));
  const cols = pts.filter((p) => p.line === pts[0]?.line).length, rows = pts.length / cols; if (!(cols > 1) || rows % 1 || rows < 2 || pts.some((p) => !Object.values(p).every(Number.isFinite))) throw new Error('This radar image has no position table.');
  const f = (k: 'line' | 'pixel' | 'lon' | 'lat') => Float64Array.from(pts, (p) => p[k]); return { rows, cols, line: f('line'), pixel: f('pixel'), lon: f('lon'), lat: f('lat') };
}
/** Line and pixel of the radar image for every cell of the grid. NaN where the image does not reach. */
export function place(m: Mesh, g: Grid): { line: Float32Array; pixel: Float32Array; any: boolean } {
  const n = g.w * g.h, line = new Float32Array(n).fill(NaN), pixel = new Float32Array(n).fill(NaN), [w, s, e, no] = g.box, dx = (e - w) / g.w, dy = (no - s) / g.h; let any = false;
  for (let r = 0; r + 1 < m.rows; r++) for (let c = 0; c + 1 < m.cols; c++) {
    const a = r * m.cols + c, q = [a, a + 1, a + m.cols + 1, a + m.cols], X = q.map((i) => (m.lon[i] - w) / dx - 0.5), Y = q.map((i) => (no - m.lat[i]) / dy - 0.5);
    const x0 = Math.max(0, Math.floor(Math.min(...X))), x1 = Math.min(g.w - 1, Math.ceil(Math.max(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y))), y1 = Math.min(g.h - 1, Math.ceil(Math.max(...Y)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let u = 0.5, v = 0.5; // position inside the four corners, found with Newton steps
      for (let k = 0; k < 6; k++) { const A = (1 - u) * (1 - v), B = u * (1 - v), C = u * v, D = (1 - u) * v, fx = A * X[0] + B * X[1] + C * X[2] + D * X[3] - x, fy = A * Y[0] + B * Y[1] + C * Y[2] + D * Y[3] - y, xu = (1 - v) * (X[1] - X[0]) + v * (X[2] - X[3]), xv = (1 - u) * (X[3] - X[0]) + u * (X[2] - X[1]), yu = (1 - v) * (Y[1] - Y[0]) + v * (Y[2] - Y[3]), yv = (1 - u) * (Y[3] - Y[0]) + u * (Y[2] - Y[1]), det = xu * yv - xv * yu; if (!det) break; u -= (fx * yv - xv * fy) / det; v -= (xu * fy - fx * yu) / det; }
      if (u < -1e-6 || v < -1e-6 || u > 1 + 1e-6 || v > 1 + 1e-6 || u !== u) continue; const i = y * g.w + x; any = true;
      line[i] = m.line[a] + v * (m.line[a + m.cols] - m.line[a]); pixel[i] = m.pixel[a] + u * (m.pixel[a + 1] - m.pixel[a]);
    }
  }
  return { line, pixel, any };
}
export interface Gain { line: number[]; pixel: number[]; sigma: number[][] }
/** The calibration table of a radar image. */
export function readGain(xml: string): Gain {
  const v = [...xml.matchAll(/<calibrationVector>([\s\S]*?)<\/calibrationVector>/g)].map((m) => ({ line: Number(/<line>([^<]+)</.exec(m[1])?.[1]), pixel: (/<pixel[^>]*>([^<]+)</.exec(m[1])?.[1] ?? '').trim().split(/\s+/).map(Number), sigma: (/<sigmaNought[^>]*>([^<]+)</.exec(m[1])?.[1] ?? '').trim().split(/\s+/).map(Number) }));
  if (!v.length || v[0].sigma.length < 2) throw new Error('This radar image has no calibration table.'); return { line: v.map((x) => x.line), pixel: v[0].pixel, sigma: v.map((x) => x.sigma) };
}
/** Calibration number at a place. The table hardly changes along the flight, so the nearest line is used. */
export function gainAt(g: Gain, line: number, pixel: number): number {
  let r = 0; while (r + 1 < g.line.length && Math.abs(g.line[r + 1] - line) <= Math.abs(g.line[r] - line)) r++;
  const step = g.pixel[1] - g.pixel[0], k = Math.max(0, Math.min(g.pixel.length - 2, Math.floor(pixel / step))), f = Math.max(0, Math.min(1, (pixel - g.pixel[k]) / (g.pixel[k + 1] - g.pixel[k]))); return g.sigma[r][k] * (1 - f) + g.sigma[r][k + 1] * f;
}
export const decibel = (dn: number, gain: number) => (dn > 0 ? 10 * Math.log10((dn * dn) / (gain * gain)) : NaN);
/** Averages decibel maps as power, which is how radar energy adds up. */
export const powerMean = (stack: Float32Array[]): Float32Array => combine(stack.map((s) => s.map((v) => 10 ** (v / 10))), 'mean').map((v) => 10 * Math.log10(v));
