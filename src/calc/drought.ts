// Drought and water balance from daily weather. Pure functions.
// SPI: McKee, Doesken & Kleist 1993, gamma fit by Thom 1958. ET0: FAO Irrigation and Drainage Paper 56 (Allen et al. 1998). VCI: Kogan 1995.
export interface Day { date: string; rain: number; tmax: number; tmin: number; rh: number; wind: number; sun: number; root: number }
const lnGamma = (x: number): number => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, s = 1.000000000190015; const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5); for (const k of c) s += k / ++y; return -t + Math.log((2.5066282746310005 * s) / x); };
/** Regularised lower incomplete gamma function P(a, x). */
export function gammaP(a: number, x: number): number {
  if (x <= 0) return 0; const f = Math.exp(-x + a * Math.log(x) - lnGamma(a));
  if (x < a + 1) { let s = 1 / a, t = s; for (let n = a + 1; t > s * 1e-12; n++) { t *= x / n; s += t; } return s * f; }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d; for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = 1 / (an * d + b); c = b + an / c; const q = d * c; h *= q; if (Math.abs(q - 1) < 1e-12) break; } return 1 - f * h;
}
/** Inverse of the standard normal distribution (Abramowitz & Stegun 26.2.23, error below 0.00045). */
export function normInv(p: number): number { const q = Math.min(p, 1 - p), t = Math.sqrt(-2 * Math.log(Math.max(q, 1e-6))), z = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t ** 3); return p < 0.5 ? -z : z; }
/** Standardised Precipitation Index of `now` against the totals of the same window in other years. */
export function spi(history: number[], now: number): number | null {
  const wet = history.filter((v) => v > 0); if (history.length < 20 || wet.length < 10) return null;
  const mean = wet.reduce((a, b) => a + b, 0) / wet.length, A = Math.log(mean) - wet.reduce((a, b) => a + Math.log(b), 0) / wet.length; if (A <= 1e-9) return null;
  const shape = (1 + Math.sqrt(1 + (4 * A) / 3)) / (4 * A), q = 1 - wet.length / history.length;
  return Math.max(-3, Math.min(3, normInv(q + (1 - q) * gammaP(shape, (now * shape) / mean))));
}
export const spiClass = (v: number) => (v <= -2 ? 'Extremely dry' : v <= -1.5 ? 'Severely dry' : v <= -1 ? 'Moderately dry' : v < 1 ? 'Near normal' : v < 1.5 ? 'Moderately wet' : v < 2 ? 'Very wet' : 'Extremely wet');

export const dayOfYear = (iso: string) => Math.round((Date.parse(iso) - Date.parse(`${iso.slice(0, 4)}-01-01`)) / 864e5) + 1;
/** Sun energy at the top of the atmosphere, MJ/m² a day (FAO-56 equation 21). */
export function topSun(lat: number, J: number): number { const f = (lat * Math.PI) / 180, dr = 1 + 0.033 * Math.cos((2 * Math.PI * J) / 365), d = 0.409 * Math.sin((2 * Math.PI * J) / 365 - 1.39), w = Math.acos(Math.max(-1, Math.min(1, -Math.tan(f) * Math.tan(d)))); return ((24 * 60) / Math.PI) * 0.082 * dr * (w * Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.sin(w)); }
const vap = (t: number) => 0.6108 * Math.exp((17.27 * t) / (t + 237.3));
/** Reference crop evapotranspiration, mm a day (FAO-56 Penman-Monteith, equation 6). Missing sunshine is estimated from temperature (equation 50). */
export function et0(d: Pick<Day, 'date' | 'tmax' | 'tmin' | 'rh' | 'wind' | 'sun'>, lat: number, elev: number): number {
  const t = (d.tmax + d.tmin) / 2, es = (vap(d.tmax) + vap(d.tmin)) / 2, ea = (es * d.rh) / 100, slope = (4098 * vap(t)) / (t + 237.3) ** 2, psy = 0.000665 * 101.3 * ((293 - 0.0065 * elev) / 293) ** 5.26;
  const Ra = topSun(lat, dayOfYear(d.date)), Rso = (0.75 + 2e-5 * elev) * Ra, Rs = Number.isFinite(d.sun) ? Math.min(d.sun, Rso) : Math.min(0.16 * Math.sqrt(Math.max(0, d.tmax - d.tmin)) * Ra, Rso);
  const Rn = 0.77 * Rs - 4.903e-9 * (((d.tmax + 273.16) ** 4 + (d.tmin + 273.16) ** 4) / 2) * (0.34 - 0.14 * Math.sqrt(ea)) * (1.35 * (Rs / Rso) - 0.35);
  return Math.max(0, (0.408 * slope * Rn + psy * (900 / (t + 273)) * d.wind * (es - ea)) / (slope + psy * (1 + 0.34 * d.wind)));
}
/** Sums `pick` over the `days` that end on the last day, for this year and for the same dates in each earlier full year. */
export function sameWindow(all: Day[], days: number, pick: (d: Day) => number, mean = false): { now: number; history: { year: number; value: number }[] } {
  const at = new Map(all.map((d, i) => [d.date, i])), end = all[all.length - 1].date, over = (i: number) => { if (i - days + 1 < 0) return NaN; let s = 0; for (let k = i - days + 1; k <= i; k++) s += pick(all[k]); return mean ? s / days : s; };
  const y = +end.slice(0, 4), md = end.slice(5) === '02-29' ? '02-28' : end.slice(5), history: { year: number; value: number }[] = [];
  for (let k = +all[0].date.slice(0, 4); k < y; k++) { const i = at.get(`${k}-${md}`), v = i === undefined ? NaN : over(i); if (Number.isFinite(v)) history.push({ year: k, value: v }); }
  return { now: over(all.length - 1), history };
}
/** Share of earlier values at or below this one, 0 to 100. */
export const percentile = (history: number[], v: number) => (history.length ? (history.filter((h) => h <= v).length / history.length) * 100 : NaN);
/** Vegetation Condition Index, 0 (worst of the years) to 100 (best). */
export const vci = (now: number, all: number[]) => { const a = Math.min(...all), b = Math.max(...all); return b - a < 0.01 ? NaN : ((now - a) / (b - a)) * 100; };
