import { describe, expect, it } from 'vitest';
import tables from '../data/gibs.json';
import { INDS, SCHEMES, align, condition, daysIn, decode, iso, mercatorRows, monthNo, monthOf, pestDays, ramp, rank, spiGrid, spread, stats, waterNeed, type Station } from './indicators';

const F = (...v: number[]) => Float32Array.from(v), T = new Map(tables.ndvi as [number, number][]);
const days = (n: number, o: object) => Array.from({ length: n }, (_, i) => ({ date: iso(monthNo(2024, 7), i + 1), tmax: 35, tmin: 25, rh: 70, wind: 2, sun: 20, rain: 0, ...o }));
describe('map colours to values', () => {
  it('reads a known colour, skips clear pixels and counts strange ones', () => { const [c, v] = tables.ndvi[70], r = decode(new Uint8ClampedArray([c >> 16, (c >> 8) & 255, c & 255, 255, 0, 0, 0, 0, 1, 2, 3, 255]), T); expect(r.values[0]).toBeCloseTo(v, 4); expect(r.values[1]).toBeNaN(); expect(r.values[2]).toBeNaN(); expect(r.unknown).toBe(1); });
  it('has rising values and no colour twice in every table', () => { for (const t of Object.values(tables)) { expect(new Set(t.map((x) => x[0])).size).toBe(t.length); for (let i = 1; i < t.length; i++) expect(t[i][1]).toBeGreaterThanOrEqual(t[i - 1][1]); } });
  it('uses a scheme that exists for each layer', () => { for (const i of INDS) { expect(SCHEMES.some((s) => s.id === i.scheme)).toBe(true); expect(i.hi).toBeGreaterThan(i.lo); } });
  it('ends a ramp on its own colours', () => { const r = ramp(['#000000', '#ffffff']); expect(r(-1)).toEqual([0, 0, 0]); expect(r(0.5)).toEqual([128, 128, 128]); expect(ramp(['#000000', '#ffffff'], true)(0)).toEqual([255, 255, 255]); });
});
describe('indexes against other years', () => {
  const years = Array.from({ length: 11 }, (_, i) => F(i / 10, i / 10, 0.5));
  it('gives 0 to 100 and turns round for heat', () => { const c = condition(F(0.25, 1, 0.5), years); expect(c[0]).toBeCloseTo(25, 3); expect(c[1]).toBe(100); expect(c[2]).toBeNaN(); expect(condition(F(0.25, 1, 0.5), years, true)[0]).toBeCloseTo(75, 3); });
  it('lines up two satellites on the years they share', () => { const a = new Map([2015, 2018, 2019, 2020].map((y) => [y, F(20, NaN)])), b = new Map([2018, 2019, 2020].map((y) => [y, F(21.5, 30)])), j = align(a, b); expect([...j.keys()].sort()).toEqual([2015, 2018, 2019, 2020]); expect(j.get(2015)![0]).toBeCloseTo(21.5, 5); expect(j.get(2015)![1]).toBeNaN(); expect(j.get(2019)![0]).toBe(21.5); });
  it('needs ten years', () => { expect(condition(F(0.2, 0.2, 0.2), years.slice(0, 9))[0]).toBeNaN(); });
  it('ranks a value and leaves short records empty', () => { expect(rank(F(0.5, 2, 0), years)[1]).toBe(100); expect(rank(F(0.5, 2, 0), years)[2]).toBe(0); expect(rank(F(1, 1, 1), years.slice(0, 3))[0]).toBeNaN(); });
  it('finds a dry month dry and a wet month wet', () => { const h = Array.from({ length: 30 }, (_, i) => F(40 + i * 4, 40 + i * 4)), s = spiGrid(F(20, 260), h); expect(s[0]).toBeLessThan(-1.5); expect(s[1]).toBeGreaterThan(1.5); });
});
describe('weather layers', () => {
  const st = (o: object): Station => ({ lon: 74, lat: 31, elev: 200, days: days(30, o) });
  it('needs less water when it rains, never below 0', () => { const dry = waterNeed(st({}), 1, 80); expect(dry).toBeGreaterThan(120); expect(dry).toBeLessThan(260); expect(waterNeed(st({ rain: 2 }), 1, 80)).toBeCloseTo(dry - 48, 3); expect(waterNeed(st({ rain: 50 }), 1, 80)).toBe(0); expect(waterNeed(st({ rain: NaN }), 1, 80)).toBeNaN(); });
  it('counts days inside the limits', () => { expect(pestDays(st({}), { low: 20, high: 33, rh: 60 })).toBe(100); expect(pestDays(st({}), { low: 20, high: 29, rh: 60 })).toBe(0); expect(pestDays(st({ rh: 50 }), { low: 20, high: 33, rh: 60 })).toBe(0); });
  it('blends between weather cells', () => { const v = spread([{ lon: 0, lat: 0, v: 0 }, { lon: 1, lat: 0, v: 10 }, { lon: 0, lat: 1, v: 0 }, { lon: 1, lat: 1, v: 10 }], { w: 2, h: 1, box: [0, 0, 1, 1] }); expect(v[0]).toBeCloseTo(2.5, 5); expect(v[1]).toBeCloseTo(7.5, 5); });
});
describe('areas and dates', () => {
  it('weights cells by their true size', () => { const s = stats(F(0, 10), { w: 1, h: 2, box: [0, 0, 1, 60] })!; expect(s.mean).toBeCloseTo((10 * Math.cos(Math.PI / 12)) / (Math.cos(Math.PI / 12) + Math.cos(Math.PI / 4)), 4); expect(stats(F(1, NaN), { w: 2, h: 1, box: [0, 0, 1, 1] })!.share).toBeCloseTo(0.5, 6); });
  it('steps over the new year', () => { expect(iso(monthNo(2026, 1) - 1)).toBe('2025-12-01'); expect(monthOf(monthNo(2026, 12))).toEqual({ y: 2026, m: 12 }); expect(daysIn(monthNo(2024, 2))).toBe(29); });
  it('keeps the edges and shifts the middle for Web Mercator', () => { const r = mercatorRows(1000, 24, 37); expect(r[0]).toBe(0); expect(r[999]).toBe(999); expect(r[500]).toBeLessThan(500); expect(r[500]).toBeGreaterThan(475); });
});
