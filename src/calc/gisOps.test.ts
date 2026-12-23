import { describe, expect, it } from 'vitest';
import { breaks, buffer, circle, clip, countInside, dissolve, grid, nearest, parseWKT } from './gisOps';
import { featureArea, featureLength, polygonArea, type Feature, type LngLat } from './geo';
import { et0, gammaP, normInv, percentile, sameWindow, spi, topSun, vci, type Day } from './drought';

const sq = (x: number, y: number, d: number, props = {}): Feature => ({ name: `s${x}`, type: 'Polygon', coords: [[[x, y], [x + d, y], [x + d, y + d], [x, y + d]]], props });
const area = (f: Feature[]) => f.reduce((s, x) => s + featureArea(x), 0), pt = (x: number, y: number): Feature => ({ name: 'p', type: 'Point', coords: [[x, y]], props: {} });
describe('map operations', () => {
  it('buffers a point to a circle, and shrinks an area', () => { expect(featureArea(circle([74.3, 31.5], 500)) / (Math.PI * 500 ** 2)).toBeCloseTo(1, 1); const a = sq(74.3, 31.5, 0.01); expect(area(buffer([a], -100))).toBeLessThan(area([a])); expect(() => buffer([pt(74, 31)], -5)).toThrow(); });
  it('merges overlapping buffers', () => { const f = [pt(74.3, 31.5), pt(74.301, 31.5)]; expect(buffer(f, 200).length).toBe(2); const m = buffer(f, 200, true); expect(m.length).toBe(1); expect(area(m)).toBeLessThan(area(buffer(f, 200))); });
  it('cuts areas, lines and points, and the inside and outside add up', () => {
    const a = sq(0, 0, 2), m = [sq(1, 0, 2)]; expect(area(clip([a], m)) + area(clip([a], m, true))).toBeCloseTo(area([a]), -4);
    const l: Feature = { name: 'l', type: 'LineString', coords: [[-1, 1], [4, 1]], props: { k: 1 } }, i = clip([l], m), o = clip([l], m, true); expect((i[0].coords as LngLat[]).map((p) => p[0])).toEqual([1, 3]); expect(o.length).toBe(2); expect(i[0].props.k).toBe(1);
    expect(featureLength(i[0]) + featureLength(o[0]) + featureLength(o[1])).toBeCloseTo(featureLength(l), 0); expect(clip([pt(2, 1), pt(0.5, 1)], m).length).toBe(1);
  });
  it('dissolves by a field', () => { const f = [sq(0, 0, 1, { u: 'a' }), sq(1, 0, 1, { u: 'a' }), sq(5, 0, 1, { u: 'b' })]; const d = dissolve(f, 'u'); expect(d.map((x) => [x.name, x.props.merged])).toEqual([['a', 2], ['b', 1]]); expect(area(d)).toBeCloseTo(area(f), -5); });
  it('makes squares and hexagons of the right size', () => { const b: [number, number, number, number] = [74.2, 31.4, 74.22, 31.42]; expect(featureArea(grid(b, 500)[0]) / 250000).toBeCloseTo(1, 1); expect(polygonArea(grid(b, 500, true)[3].coords as LngLat[][]) / ((Math.sqrt(3) / 2) * 250000)).toBeCloseTo(1, 1); expect(() => grid([70, 30, 75, 35], 100)).toThrow(/10,000/); });
  it('finds the nearest place on a line, not only its corners', () => { const r: Feature = { name: 'road', type: 'LineString', coords: [[74, 31], [75, 31]], props: {} }, n = nearest([pt(74.5, 31.01)], [r])[0]; expect(n.props.to).toBe('road'); expect(+n.props.distance_m).toBeCloseTo(1113, -1); });
  it('counts points in areas and reads WKT', () => { expect(countInside([sq(0, 0, 1), sq(5, 5, 1)], [pt(0.5, 0.5), pt(0.2, 0.2), pt(9, 9)]).map((f) => f.props.count)).toEqual([2, 0]); const w = parseWKT('POINT(74.3 31.5) POLYGON((0 0,4 0,4 4,0 0),(1 1,2 1,2 1.5,1 1)) MULTIPOLYGON(((0 0,1 0,1 1,0 0)),((5 5,6 5,6 6,5 5))) MULTIPOINT((1 2),(3 4))'); expect(w.map((f) => f.type)).toEqual(['Point', 'Polygon', 'Polygon', 'Polygon', 'Point', 'Point']); expect(w[1].coords.length).toBe(2); expect(() => parseWKT('POINT(500 2)')).toThrow(); });
  it('makes class limits', () => { expect(breaks([0, 10], 2, 'equal')).toEqual([5, 10]); expect(breaks([1, 2, 3, 100], 2, 'quantile')).toEqual([2, 100]); });
});
describe('drought', () => {
  it('matches known gamma and normal values', () => { expect(gammaP(1, 1)).toBeCloseTo(0.63212, 5); expect(gammaP(3, 6)).toBeCloseTo(0.93803, 4); expect(normInv(0.975)).toBeCloseTo(1.96, 2); expect(normInv(0.5)).toBeCloseTo(0, 3); });
  it('gives 3.9 mm for FAO-56 example 18, and the sun of example 8', () => { expect(topSun(-20, 246)).toBeCloseTo(32.2, 1); expect(et0({ date: '2001-07-06', tmax: 21.5, tmin: 12.3, rh: (1.409 / 1.997) * 100, wind: 2.078, sun: 22.07 }, 50.8, 100)).toBeCloseTo(3.9, 1); });
  it('gives an SPI near zero for a middle year and below -1 for a dry one', () => { const h = Array.from({ length: 40 }, (_, i) => 60 + 40 * Math.sin(i * 2.4) + (i % 5) * 3); const m = [...h].sort((a, b) => a - b)[20]; expect(Math.abs(spi(h, m)!)).toBeLessThan(0.4); expect(spi(h, 12)!).toBeLessThan(-1); expect(spi([1, 2], 1)).toBeNull(); });
  it('compares the same dates in earlier years', () => { const all: Day[] = []; for (let t = Date.parse('2000-01-01'); t <= Date.parse('2003-03-31'); t += 864e5) { const date = new Date(t).toISOString().slice(0, 10); all.push({ date, rain: +date.slice(0, 4) - 1999, tmax: 1, tmin: 0, rh: 1, wind: 1, sun: 1, root: 0.5 }); } const w = sameWindow(all, 30, (d) => d.rain); expect(w.now).toBe(120); expect(w.history.map((h) => h.value)).toEqual([30, 60, 90]); });
  it('ranks and scales', () => { expect(percentile([1, 2, 3, 4], 2)).toBe(50); expect(vci(0.4, [0.2, 0.4, 0.6])).toBeCloseTo(50); });
});
