export type Cell = string | number | null;
export interface DataSet { id: string; title: string; source: string; licence: string; note: string; rows: number; cols: { name: string; num: boolean }[]; label: string[]; target: string; inputs: string[] }
const kept = new Map<string, Promise<unknown>>();
const get = <T,>(file: string): Promise<T> => { if (!kept.has(file)) { const p = fetch(`/pakdata/${file}.json`).then((r) => { if (!r.ok) throw new Error('The data table could not be opened.'); return r.json(); }); p.catch(() => kept.delete(file)); kept.set(file, p); } return kept.get(file) as Promise<T>; };
export const loadIndex = () => get<{ from: string; sets: DataSet[] }>('index');
export const loadRows = (id: string) => get<Cell[][]>(id);
const UNITS: [RegExp, string][] = [[/_per_sq_km$/, ' per sq km'], [/_mm_month$/, ' (mm a month)'], [/_mj_m2_day$/, ' (MJ/m² a day)'], [/_mm_day$/, ' (mm a day)'], [/_kg_per_ha$/, ' (kg per ha)'], [/_ugm3$/, ' (µg/m³)'], [/_m3s$/, ' (m³/s)'], [/_(sq_km|km2)$/, ' (sq km)'], [/_pct$/, ' (%)'], [/_share$/, ' (share)'], [/_mm$/, ' (mm)'], [/_kmh$/, ' (km/h)'], [/_km$/, ' (km)'], [/_ha$/, ' (ha)'], [/_c$/, ' (°C)'], [/_m$/, ' (m)'], [/_t$/, ' (t)'], [/_musd$/, ' (million US$)']];
/** "hh_no_toilet_pct" becomes "Households: no toilet (%)". */
export function nice(name: string) {  if (!name) return ''; let unit = '', n = name; for (const [re, u] of UNITS) if (re.test(n)) { unit = u; n = n.replace(re, ''); break; } n = n.replace(/^hh_/, 'households: ').replace(/pm2_5/, 'PM2.5').replace(/pm10/, 'PM10').replace(/^pop_/, 'population ').replace(/_/g, ' '); return n[0].toUpperCase() + n.slice(1) + unit; }
