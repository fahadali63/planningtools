import { describe, expect, it } from 'vitest';
import { featureArea, type Feature, type LngLat } from './geo';
import { breaks } from './gisOps';
import { check, climb, ellipse, hotspots, krige, matrix, natural, profile, selfCrosses, sight, smallestBox, splitLines, summary, voronoi, groups, variogram } from './gisStats';
import { reachAreas, timeNet, trip, usage, type Speeds } from './travel';

const sp: Speeds = { walk: 4.8, bike: 15, limit: 0.85, link: 0.7, car: { motorway: 100, primary: 50, residential: 25, service: 15, unclassified: 30 } };
const M = 1 / 111195.08, at = (x: number, y: number): LngLat => [74 + (x * M) / Math.cos((31 * Math.PI) / 180), 31 + y * M];
const ln = (p: [number, number][], props: Feature['props'] = {}): Feature => ({ name: 'r', type: 'LineString', coords: p.map(([x, y]) => at(x, y)), props }), pt = (x: number, y: number, props: Feature['props'] = {}): Feature => ({ name: `${x}`, type: 'Point', coords: [at(x, y)], props }), poly = (p: [number, number][], props: Feature['props'] = {}): Feature => ({ name: 'a', type: 'Polygon', coords: [p.map(([x, y]) => at(x, y))], props });

describe('travel', () => {
  it('knows who may use a road', () => {
    expect(usage({ highway: 'footway' }, 'car', sp)).toBeNull(); expect(usage({ highway: 'motorway' }, 'walk', sp)).toBeNull(); expect(usage({ highway: 'motorway' }, 'car', sp)).toEqual({ kmh: 100, ahead: true, back: false }); expect(usage({ highway: 'primary', maxspeed: '40' }, 'car', sp)!.kmh).toBeCloseTo(34); expect(usage({ highway: 'primary_link' }, 'car', sp)!.kmh).toBeCloseTo(35);
    expect(usage({ highway: 'residential', oneway: 'yes' }, 'walk', sp)).toEqual({ kmh: 4.8, ahead: true, back: true }); expect(usage({ highway: 'residential', oneway: '-1' }, 'car', sp)).toEqual({ kmh: 25, ahead: false, back: true }); expect(usage({ highway: 'residential', access: 'private' }, 'car', sp)).toBeNull(); expect(usage({ highway: 'steps' }, 'bike', sp)).toBeNull(); expect(usage({}, 'car', sp)!.kmh).toBe(30);
  });
  it('times a walk, and takes the faster road in a car', () => {
    const short = ln([[0, 0], [1000, 0]], { highway: 'residential' }), long = ln([[0, 0], [0, 200], [1000, 200], [1000, 0]], { highway: 'primary' }); expect(trip([short], at(0, 0), at(1000, 0), 'walk', sp).props.minutes).toBe(12.5); expect(trip([short, long], at(0, 0), at(1000, 0), 'walk', sp).props.length_m).toBe(1000); expect(trip([short, long], at(0, 0), at(1000, 0), 'car', sp).props.length_m).toBe(1400);
    expect(() => trip([ln([[0, 0], [1000, 0]], { highway: 'residential', oneway: '-1' })], at(0, 0), at(1000, 0), 'car', sp)).toThrow(/no way/); expect(() => timeNet([ln([[0, 0], [9, 0]], { highway: 'steps' })], 'car', sp)).toThrow(/driving/);
  });
  it('makes bands of land around the roads', () => { const f = reachAreas([ln([[0, 0], [3000, 0]], { highway: 'residential' })], [pt(0, 0)], [5, 10], 'walk', sp, 50); expect(f.map((x) => x.props.minutes).sort()).toEqual([10, 5]); const five = featureArea(f.find((x) => x.props.minutes === 5)!); expect(five).toBeGreaterThan(400 * 100 * 0.95); expect(five).toBeLessThan(400 * 100 + 50 * 50 * Math.PI * 1.5); });
});
describe('statistics', () => {
  it('summarises by group', () => { const s = summary([pt(0, 0, { t: 'a', v: 2 }), pt(9, 0, { t: 'a', v: 4 }), pt(5, 5, { t: 'b', v: 7 }), pt(5, 9, { t: 'b', v: '' }), pt(5, 9, { t: 'b' })], 't', 'v'); expect(s[0].props).toMatchObject({ count: 3, sum: 7, average: 7 }); expect(s[1].props).toMatchObject({ count: 2, sum: 6, average: 3, middle: 3, lowest: 2, highest: 4, spread: 1.4142136 }); });
  it('finds natural breaks', () => { expect(natural([1, 2, 3, 20, 21, 22, 90, 91], 3)).toEqual([3, 22, 91]); expect(breaks([1, 2, 50, 51], 2, 'natural', natural)).toEqual([2, 51]); expect(natural(Array.from({ length: 5000 }, (_, i) => i), 5).at(-1)).toBe(4999); });
  it('finds a hot corner and groups two villages', () => { const f = Array.from({ length: 100 }, (_, i) => pt((i % 10) * 100, Math.floor(i / 10) * 100, { v: i % 10 < 3 && i < 30 ? 50 : 1 })), h = hotspots(f, 'v', 150); expect(h.feats[11].props.spot).toBe('High cluster, 99%'); expect(h.feats[88].props.spot).toBe('No clear cluster'); expect(h.moran).toBeGreaterThan(0.5);
    const g = groups([pt(0, 0), pt(10, 0), pt(5000, 0), pt(5010, 0)], 2).map((x) => x.props.group); expect(g[0]).toBe(g[1]); expect(g[2]).toBe(g[3]); expect(g[0]).not.toBe(g[2]); });
  it('kriging goes through the points and follows a slope', () => { const f = Array.from({ length: 49 }, (_, i) => pt((i % 7) * 100, Math.floor(i / 7) * 100, { v: (i % 7) * 10 })), a = at(25, 25), b = at(575, 575), k = krige(f, 'v', { w: 11, h: 11, box: [a[0], a[1], b[0], b[1]] }), v = k.value.values; expect(v[60]).toBeCloseTo(30, 0); expect(v[55]).toBeLessThan(v[65]); expect(k.miss).toBeLessThan(5); const m = variogram([[0, 0], [100, 0], [200, 0], [300, 0]], [5, 5, 5, 5]); expect(m.sill + m.nugget).toBeCloseTo(0, 6); });
  it('measures every pair', () => { const m = matrix([pt(0, 0)], [pt(300, 400), pt(50, 0)]); expect(m[0].props.closest_m).toBe(50); expect(m[0].props['to 300']).toBeCloseTo(500, -1); });
});
describe('shapes', () => {
  it('Voronoi areas fill the box without overlap', () => { const a = at(0, 0), b = at(1000, 1000), v = voronoi([pt(250, 500), pt(750, 500), pt(500, 900), pt(500, 900)], [a[0], a[1], b[0], b[1]]); expect(v).toHaveLength(3); expect(v.reduce((s, f) => s + featureArea(f), 0) / 1e6).toBeCloseTo(1, 1); const two = voronoi([pt(250, 500), pt(750, 500)], [a[0], a[1], b[0], b[1]]); expect(featureArea(two[0]) / featureArea(two[1])).toBeCloseTo(1, 3); });
  it('finds the smallest turned box', () => { const c = Math.SQRT1_2, r = ([x, y]: [number, number]): [number, number] => [x * c - y * c, x * c + y * c], b = smallestBox([poly(([[0, 0], [100, 0], [100, 40], [0, 40]] as [number, number][]).map(r))], false)[0].props; expect(b.box_length_m).toBeCloseTo(100, 0); expect(b.box_width_m).toBeCloseTo(40, 0); expect(b.box_direction_deg).toBeCloseTo(45, 0); });
  it('cuts lines at crossings and at T junctions', () => { expect(splitLines([ln([[0, 0], [100, 0]]), ln([[50, -50], [50, 50]])])).toHaveLength(4); expect(splitLines([ln([[0, 0], [100, 0]]), ln([[50, 0], [50, 50]])])).toHaveLength(3); expect(splitLines([ln([[0, 0], [50, 0], [100, 0]]), ln([[50, 0], [50, 50]])])).toHaveLength(3); expect(splitLines([ln([[0, 0], [50, 0], [100, 0]])])).toHaveLength(1); });
  it('finds and mends broken shapes', () => { const bow = poly([[0, 0], [100, 100], [100, 0], [0, 100]]), ok = poly([[200, 0], [300, 0], [300, 100]]); expect(selfCrosses(bow)).toBe(true); expect(selfCrosses(ok)).toBe(false); const r = check([bow, ok, ok, poly([[0, 0], [1, 1], [2, 2]]), ln([[0, 0], [0, 0], [5, 0]])], true); expect(r.found).toEqual({ 'Edge crosses itself': 1, 'Copy of another feature': 1, 'Area is empty': 1, 'Same point twice': 1 }); const m = r.feats.filter((f) => /crosses/.test(String(f.props.problem))); expect(m.reduce((s, f) => s + featureArea(f), 0)).toBeCloseTo(5000, -2); expect(m.some(selfCrosses)).toBe(false); expect(check([bow, ok], false).feats).toHaveLength(2); });
  it('draws an ellipse of the right size', () => { expect(featureArea(ellipse(at(0, 0), 200, 100, 30))).toBeCloseTo((Math.PI * 200 * 100) / 4, -2); });
});
describe('heights', () => {
  const b = at(1000, 100), g = { w: 100, h: 10, box: [74, 31, b[0], b[1]] as [number, number, number, number] }, make = (f: (x: number) => number) => ({ grid: g, values: Float32Array.from({ length: 1000 }, (_, i) => f((i % 100) * 10 + 5)) });
  it('reads a slope', () => { const p = profile(make((x) => x / 10), [at(100, 50), at(900, 50)]), k = climb(p); expect(k.up).toBeCloseTo(80, 0); expect(k.down).toBeLessThan(0.5); expect(k.steep).toBeCloseTo(10, 0); expect(() => profile(make(() => 1), [at(5000, 50), at(6000, 50)])).toThrow(/does not cross/); });
  it('knows what a hill hides', () => { const hill = make((x) => (Math.abs(x - 500) < 30 ? 20 : 0)); expect(sight(hill, at(50, 50), at(950, 50), 1.6, 0).seen).toBe(false); expect(sight(hill, at(50, 50), at(950, 50), 30, 30).seen).toBe(true); });
});
