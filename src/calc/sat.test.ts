import { expect, it } from 'vitest';
import { PRODUCTS, SOURCES, combine, correlate, decibel, forestUrl, gainAt, index, monthsIn, nearPasses, parts, place, plain, powerMean, reach, readGain, readMesh, stretch, tiles10, waterUrl } from './sat';
import { SCHEMES } from './indicators';
const f = (...v: number[]) => Float32Array.from(v);
it('every product has a source and a colour scheme', () => { for (const p of PRODUCTS) { expect(SOURCES.some((s) => s.id === p.source), p.id).toBe(true); expect(SCHEMES.some((s) => s.id === p.scheme), p.id).toBe(true); expect(p.hi).toBeGreaterThan(p.lo); } expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(PRODUCTS.length); });
it('cuts periods into months, seasons and years', () => {
  const s = { from: '2023-11-15', to: '2025-02-10' }, all = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; expect(monthsIn(s, all)).toHaveLength(16); expect(monthsIn(s, [12, 1, 2])).toHaveLength(6);
  const q = parts(s, 'season', all); expect(q.map((x) => x.label)).toEqual(['Nov 2023', 'Dec to Feb 2024', 'Mar to May 2024', 'Jun to Aug 2024', 'Sep to Nov 2024', 'Dec to Feb 2025']); expect(q[0].from).toBe('2023-11-15'); expect(q[1]).toMatchObject({ from: '2023-12-01', to: '2024-02-29' }); expect(q[5].to).toBe('2025-02-10');
  expect(parts(s, 'year', all).map((x) => x.label)).toEqual(['2023', '2024', '2025']); expect(parts(s, 'month', [6])).toEqual([{ from: '2024-06-01', to: '2024-06-30', label: 'Jun 2024' }]);
});
it('indexes, combining and stretching', () => {
  const b = { blue: 0.05, green: 0.1, red: 0.1, nir: 0.4, swir: 0.2 }; expect(index('ndvi', b)).toBeCloseTo(0.6); expect(index('ndwi', b)).toBeCloseTo(-0.6); expect(index('ndbi', b)).toBeCloseTo(-1 / 3); expect(index('evi', b)).toBeCloseTo(0.75 / (0.4 + 0.6 - 0.375 + 1));
  expect([...combine([f(1, NaN), f(5, NaN), f(3, 2)], 'median')]).toEqual([3, 2]); expect([...combine([f(1, NaN), f(4, NaN)], 'mean')]).toEqual([2.5, NaN]);
  expect(stretch(Float32Array.from({ length: 101 }, (_, i) => i), 80)).toEqual([10, 90]); expect(stretch(f(NaN), 98)).toBeNull(); expect(stretch(f(2, 2), 98)).toEqual([1.5, 2.5]);
});
it('correlates cell by cell and needs enough months', () => { const a = [1, 2, 3, 4, 5, 6].map((v) => f(v, v, v, 1)), b = [2, 4, 6, 8, 10, 12].map((v, i) => f(v, -v, i ? v : NaN, v)), r = correlate(a, b); expect(r[0]).toBeCloseTo(1); expect(r[1]).toBeCloseTo(-1); expect(r[2]).toBeNaN(); expect(r[3]).toBeNaN(); });
it('names the 10 degree files and reads their codes', () => {
  expect(tiles10([69, 29, 71, 31])).toEqual([{ lon: 60, lat: 40 }, { lon: 70, lat: 40 }, { lon: 60, lat: 30 }, { lon: 70, lat: 30 }]); expect(waterUrl('change', { lon: 70, lat: 40 })).toMatch(/change_70E_40Nv1_4_2021\.tif$/); expect(forestUrl('gain', { lon: 70, lat: 40 })).toMatch(/_gain_40N_070E\.tif$/);
  expect(plain('change', 100)).toBe(0); expect(plain('change', 253)).toBeNaN(); expect(plain('occurrence', 0)).toBeNaN(); expect(plain('lossyear', 25)).toBe(2025); expect(plain('lossyear', 0)).toBeNaN();
});
it('finds radar passes near 6 in the morning and evening', () => {
  const n = (t: string) => `GRD/2024/11/8/IW/DV/S1A_IW_GRDH_1SDV_20241108T${t}_20241108T010034_056456_06EB55_CE8A/`, p = nearPasses([n('010009'), n('070009'), n('130009'), 'GRD/x/'], 74.3); expect(p.map((x) => x.morning)).toEqual([true, false]);
  const r = reach(p[0], { lon: 75.4, lat: 31 }, 25); expect(r.start - p[0].start).toBeCloseTo(100, 0); expect(r.lon).toBeLessThan(75.4);
});
it('places a radar image on the map and calibrates it', () => {
  const pt = (l: number, p: number, lat: number, lon: number) => `<geolocationGridPoint><line>${l}</line><pixel>${p}</pixel><latitude>${lat}</latitude><longitude>${lon}</longitude></geolocationGridPoint>`; // a tilted image, first column in the east
  const at = (l: number, p: number): [number, number] => [32 - l * 1e-4 + p * 1e-5, 75 - p * 1e-4 - l * 2e-5], xml = [0, 5000, 10000].flatMap((l) => [0, 4000, 8000].map((p) => pt(l, p, ...at(l, p)))).join('');
  const m = readMesh(xml); expect([m.rows, m.cols]).toEqual([3, 3]); const [lat, lon] = at(3300, 5100), r = place(m, { w: 1, h: 1, box: [lon - 0.001, lat - 0.001, lon + 0.001, lat + 0.001] }); expect(r.line[0]).toBeCloseTo(3300, 0); expect(r.pixel[0]).toBeCloseTo(5100, 0); expect(place(m, { w: 2, h: 2, box: [10, 10, 11, 11] }).any).toBe(false);
  const g = readGain([0, 1000].map((l) => `<calibrationVector><line>${l}</line><pixel count="3">0 40 80</pixel><sigmaNought count="3">${100 + l} 200 300</sigmaNought></calibrationVector>`).join('')); expect(gainAt(g, 10, 20)).toBe(150); expect(gainAt(g, 900, 0)).toBe(1100); expect(gainAt(g, 0, 60)).toBe(250); expect(decibel(100, 100)).toBe(0); expect(decibel(0, 100)).toBeNaN(); expect(powerMean([f(0), f(-10)])[0]).toBeCloseTo(10 * Math.log10(0.55), 4);
  expect(() => readMesh('<x/>')).toThrow(); expect(() => readGain('')).toThrow();
});
