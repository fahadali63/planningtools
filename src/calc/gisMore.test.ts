import { describe, expect, it } from 'vitest';
import { featureArea, haversine, type Feature, type LngLat } from './geo';
import { compile } from './expr';
import * as M from './gisMore';
import * as R from './raster';

const sq = (x: number, y: number, s: number, name = 'a', props: Feature['props'] = {}): Feature => ({ name, type: 'Polygon', coords: [[[x, y], [x + s, y], [x + s, y + s], [x, y + s]]], props });
const pt = (x: number, y: number, props: Feature['props'] = {}, name = 'p'): Feature => ({ name, type: 'Point', coords: [[x, y]], props });
const ln = (p: LngLat[], name = 'l'): Feature => ({ name, type: 'LineString', coords: p, props: {} });
const G = (w: number, h: number, d = 0.001) => ({ w, h, box: [74, 31, 74 + w * d, 31 + h * d] as [number, number, number, number] });
const run = (s: string, v: Record<string, number | string> = {}) => compile(s, Object.keys(v))((k) => v[k]);

describe('formula reader', () => {
  it('follows the order of operations', () => { expect(run('2+3*4')).toBe(14); expect(run('-2^2')).toBe(-4); expect(run('2^3^2')).toBe(512); expect(run('(2+3)*4')).toBe(20); expect(run('10-4-3')).toBe(3); expect(run('2*-3')).toBe(-6); });
  it('reads fields, tests and functions', () => { expect(run('[plot area]/a', { 'plot area': 90, a: 30 })).toBe(3); expect(run('if(a>=5,"big","small")', { a: 5 })).toBe('big'); expect(run('kind="Park"', { kind: 'Park' })).toBe(1); expect(run('max(1,a,3)', { a: 7 })).toBe(7); expect(run('round(3.14159,2)')).toBe(3.14); });
  it('refuses mistakes in plain words', () => { expect(() => run('1+')).toThrow(/ends too early/); expect(() => run('zz+1')).toThrow(/no field/); expect(() => run('alert(1)')).toThrow(/not a known function/); expect(() => run('1;2')).toThrow(/cannot be used/); expect(() => run('(1+2')).toThrow(/missing/); expect(run('1/0')).toBeNaN(); });
});
describe('layers', () => {
  it('overlays areas and keeps both sets of fields', () => { const o = M.overlay([sq(74, 31, 0.02, 'zone', { id: 1 })], [sq(74.01, 31, 0.02, 'flood', { id: 9 })]); expect(o).toHaveLength(1); expect(o[0].props).toEqual({ id: 1, id_2: 9 }); expect(featureArea(o[0]) / featureArea(sq(74, 31, 0.02))).toBeCloseTo(0.5, 3); });
  it('picks by touching, inside and distance', () => {
    const a = sq(74, 31, 0.01), pts = [pt(74.005, 31.005), pt(74.011, 31.005), pt(74.05, 31)]; expect(M.pickByPlace(pts, [a], 'inside')).toHaveLength(1); expect(M.pickByPlace(pts, [a], 'near', 100)).toHaveLength(2); expect(M.pickByPlace(pts, [a], 'near', 90)).toHaveLength(1);
    const road = ln([[73.99, 31.005], [74.02, 31.005]]); expect(M.pickByPlace([road], [a], 'touch')).toHaveLength(1); expect(M.pickByPlace([road], [a], 'inside')).toHaveLength(0); expect(M.meets(sq(74.002, 31.002, 0.001), a)).toBe(true); expect(M.apart(pt(74.011, 31.005), a)).toBeCloseTo(haversine([74.01, 31.005], [74.011, 31.005]), 0);
  });
  it('joins by place and by table', () => { const j = M.joinByPlace([pt(74.005, 31.005), pt(75, 31)], [sq(74, 31, 0.01, 'Ward 1', { pop: 50 })]); expect(j[0].props).toEqual({ inside: 'Ward 1', pop: 50 }); expect(j[1].props).toEqual({ inside: '' }); const t = M.joinTable([sq(74, 31, 1, 'Lahore')], 'name', [{ d: ' lahore', pop: 13 }], 'd'); expect(t.matched).toBe(1); expect(t.feats[0].props.pop).toBe(13); expect(() => M.joinTable([sq(74, 31, 1, 'X')], 'name', [{ d: 'Y' }], 'd')).toThrow(/No row/); });
  it('calculates a field', () => { expect(M.calcField([sq(74, 31, 1, 'a', { plots: 100, kanal: 40 })], 'density', '[plots]/[kanal]')[0].props.density).toBe(2.5); });
  it('measures in kanal', () => { const s = Math.sqrt(4500 * 100) * 0.3048, k = s / 111319.49, f: Feature = { name: 's', type: 'Polygon', props: {}, coords: [[[74, 0], [74 + k, 0], [74 + k, k], [74, k]]] }; expect(M.measure([f])[0].props.area_kanal as number).toBeCloseTo(100, 0); });
  it('simplifies, reshapes and spaces points', () => {
    expect((M.simplify([ln([[74, 31], [74.001, 31.000001], [74.002, 31]])], 5)[0].coords as LngLat[]).length).toBe(2); expect((M.simplify([ln([[74, 31], [74.001, 31.001], [74.002, 31]])], 5)[0].coords as LngLat[]).length).toBe(3);
    const dense: Feature = { ...sq(74, 31, 0.01), coords: [[[74, 31], [74.005, 31], [74.01, 31], [74.01, 31.01], [74, 31.01], [74, 31.005]]] }; expect((M.simplify([dense], 1)[0].coords as LngLat[][])[0]).toHaveLength(4);
    const e = M.reshape([sq(74, 31, 0.01)], 'edges'); expect(featureArea(M.reshape(e, 'areas')[0])).toBeCloseTo(featureArea(sq(74, 31, 0.01)), 3); expect(M.reshape([sq(74, 31, 1)], 'corners')).toHaveLength(4);
    const L = ln([[74, 31], [74.01, 31]]); expect(M.along([L], 100)).toHaveLength(Math.floor(haversine([74, 31], [74.01, 31]) / 100) + 1);
  });
  it('scatters the same points for the same seed, all inside', () => { const a = [sq(74, 31, 0.01)], p = M.scatter(a, 50, 3); expect(p).toEqual(M.scatter(a, 50, 3)); expect(M.pickByPlace(p, a, 'inside')).toHaveLength(50); });
});
describe('routes', () => {
  const net = [ln([[74, 31], [74.01, 31], [74.02, 31]]), ln([[74.01, 31], [74.01, 31.01]]), ln([[74.01, 31.01], [74.02, 31.01], [74.02, 31]]), ln([[75, 31], [75.01, 31]])];
  it('finds the shortest way', () => { const r = M.route(net, [74, 31], [74.02, 31]); expect(r.props.length_m).toBe(Math.round(haversine([74, 31], [74.02, 31]))); expect(M.route(net, [74, 31], [74.0201, 31.0101]).coords).toHaveLength(4); });
  it('says when places are not joined', () => { expect(() => M.route(net, [74, 31], [75, 31])).toThrow(/not joined/); });
  it('cuts the reach exactly at the limit', () => { const r = M.reach([net[0]], [pt(74, 31)], 500), len = r.reduce((s, f) => s + haversine((f.coords as LngLat[])[0], (f.coords as LngLat[])[1]), 0); expect(len).toBeCloseTo(500, 0); });
});
describe('rasters', () => {
  const g = G(20, 20), z = (f: (x: number, y: number) => number): R.Raster => ({ grid: g, values: Float32Array.from({ length: 400 }, (_, i) => f(i % 20, (i / 20) | 0)) });
  it('calculates with two rasters', () => { expect(R.calc({ a: z(() => 6), b: z((x) => x) }, '(a-b)/(a+b)').values[2]).toBeCloseTo(0.5, 5); });
  it('classifies and traces areas with holes', () => {
    const c = R.classify(z((x, y) => (x > 5 && x < 10 && y > 5 && y < 10 ? 9 : 1)), [5]), a = R.toAreas(c); expect(a).toHaveLength(2); const big = a.find((f) => f.props.value === 1)!; expect(big.coords).toHaveLength(2);
    expect(a.reduce((s, f) => s + featureArea(f), 0) / featureArea({ ...big, coords: [[[74, 31], [74.02, 31], [74.02, 31.02], [74, 31.02]]] })).toBeCloseTo(1, 6);
  });
  it('traces cells that only meet at a corner', () => { const a = R.toAreas(z((x, y) => ((x === 3 && y === 3) || (x === 4 && y === 4) ? 2 : 1))); expect(a.filter((f) => f.props.value === 2)).toHaveLength(2); const one = featureArea(a.find((f) => f.props.value === 1)!); expect(one / (398 * featureArea(a.find((f) => f.props.value === 2)!))).toBeCloseTo(1, 3); });
  it('averages inside areas', () => { const s = R.zonal([sq(74, 31, 0.01)], z((x) => x), 'h')[0].props; expect(s.h_cells).toBe(100); expect(s.h_mean).toBeCloseTo(4.5, 5); expect(s.h_max).toBe(9); expect(R.zonal([sq(80, 31, 0.01)], z(() => 1))[0].props.r_cells).toBe(0); });
  it('reads slope and aspect of a plane', () => { const m = R.cellSize(g), p = z((x) => x * m.x * 0.1), i = 210; expect(R.slope(p).values[i]).toBeCloseTo((Math.atan(0.1) * 180) / Math.PI, 1); expect(R.aspect(p).values[i]).toBeCloseTo(270, 1); expect(R.aspect(z((_, y) => -y)).values[i]).toBeCloseTo(180, 1); expect(R.aspect(z(() => 5)).values[i]).toBeNaN(); });
  it('interpolates through the points', () => { const p = [pt(...R.middle(g, 0), { v: 10 }), pt(...R.middle(g, 399), { v: 20 })], r = R.idw(p, 'v', g); expect(r.values[0]).toBe(10); expect(r.values[399]).toBe(20); expect(Math.min(...r.values)).toBeGreaterThanOrEqual(10); });
  it('density adds up to the number of points', () => { const r = R.density([pt(74.01, 31.01), pt(74.0101, 31.0101)], 500, g), c = R.cellSize(g); expect(r.values.reduce((s, v) => s + v, 0) * (c.x * c.y) / 1e6).toBeCloseTo(2, 1); });
  it('drains a valley to its outlet and fills hollows', () => {
    const v = z((x, y) => Math.abs(x - 10) * 5 + (19 - y) * 1 + 100), f = R.flow(v), all = R.summary(f.hectares)!; expect(f.hectares.values[19 * 20 + 10]).toBe(all.max); expect(all.max / R.summary(v)!.hectares).toBeGreaterThan(0.99);
    const pit = z((x, y) => (x === 10 && y === 10 ? 1 : 50 + x)); expect(R.flow(pit).filled.values[210]).toBe(59); const b = R.basin(v, R.middle(g, 19 * 20 + 10)); expect(b.hectares).toBe(all.max); expect(R.summary(b.raster)!.hectares).toBeCloseTo(b.hectares, 2); expect(R.streams(v, 50).length).toBeGreaterThan(0);
  });
  it('a wall hides what is behind it', () => { const s = R.viewshed(z((x) => (x === 10 ? 60 : 0)), R.middle(g, 200), 1.6, 0, 1e5); expect(s.values[205]).toBe(1); expect(s.values[210]).toBe(1); expect(s.values[215]).toBe(0); });
});
