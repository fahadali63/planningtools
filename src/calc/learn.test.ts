import { describe, expect, it } from 'vitest';
import { crossCheck, forest, importance, linear } from './learn';
import { hull, middles, pick } from './gisOps';
import { fitBox, mercator, roadWidth, unmercator, worldFile } from './mapArt';
import type { Feature, LngLat } from './geo';

const X = Array.from({ length: 200 }, (_, i) => [i % 17, (i * 7) % 23, (i * 13) % 11]), y = X.map(([a, b]) => 3 * a - 2 * b + 5), ids = y.map((_, i) => String(i));
describe('learning from a table', () => {
  it('finds a straight line', () => { const m = linear(X, y, 0); expect(m.predict([10, 5, 3])).toBeCloseTo(25, 6); expect(m.weights[2]).toBeCloseTo(0, 6); });
  it('scores unseen rows well when there is a pattern', () => { expect(crossCheck(X, y, ids, linear).r2).toBeGreaterThan(0.99); expect(crossCheck(X, y, ids, (a, b) => forest(a, b, 40)).r2).toBeGreaterThan(0.8); });
  it('scores near zero or below when there is no pattern', () => { const s = Math.sin, noise = y.map((_, i) => (s(i * 91.7) * 43758.5) % 1); expect(crossCheck(X, noise, ids, linear).r2).toBeLessThan(0.1); });
  it('keeps rows of one group in the same part', () => { const g = y.map((_, i) => `g${i % 5}`), seen: number[] = []; crossCheck(X, y, g, (a, b) => { seen.push(a.length); return linear(a, b); }); expect(seen).toEqual([160, 160, 160, 160, 160]); });
  it('gives an unused input almost no weight', () => { const im = importance(linear(X, y), X, y); expect(im[2]).toBeLessThan(0.02); expect(im[0] + im[1]).toBeGreaterThan(0.98); });
});
const pt = (name: string, at: LngLat, props = {}): Feature => ({ name, type: 'Point', coords: [at], props });
describe('more layer operations', () => {
  const f = [pt('A', [74, 31], { beds: 12 }), pt('b', [75, 31], { beds: 40 }), pt('c', [75, 32]), pt('d', [74, 32]), pt('e', [74.5, 31.5])];
  it('draws the outline without inner points', () => { expect((hull(f)[0].coords as LngLat[][])[0]).toHaveLength(4); expect(() => hull(f.slice(0, 2))).toThrow(); });
  it('picks by number and by text', () => { expect(pick(f, 'beds', 'above', '20').map((x) => x.name)).toEqual(['b']); expect(pick(f, 'name', 'is', 'a')).toHaveLength(1); expect(() => pick(f, 'beds', 'below', '')).toThrow(); });
  it('turns areas into middle points', () => { expect(middles(hull(f))[0]).toMatchObject({ type: 'Point', coords: [[74.5, 31.5]] }); });
});
describe('map pictures', () => {
  it('goes to Web Mercator and back', () => { const p = mercator([74.34, 31.52]); expect(p[0]).toBeCloseTo(8275491, -2); const b = unmercator(p); expect(b[0]).toBeCloseTo(74.34, 9); expect(b[1]).toBeCloseTo(31.52, 9); });
  it('writes the centre of the first cell in the world file', () => { expect(worldFile([0, 0, 100, 50], 10, 5).trim().split('\n').map(Number)).toEqual([10, 0, 0, -10, 5, 45]); });
  it('grows a box to the paper shape and keeps the area inside', () => { const b = fitBox([74, 31, 74.1, 31.1], 0.7), [x0, y0] = mercator([b[0], b[1]]), [x1, y1] = mercator([b[2], b[3]]); expect((x1 - x0) / (y1 - y0)).toBeCloseTo(0.7, 6); expect(b[0]).toBeLessThanOrEqual(74 + 1e-9); expect(b[3]).toBeGreaterThanOrEqual(31.1); });
  it('draws ramps as wide as their road', () => { expect(roadWidth('primary_link')).toBe(roadWidth('primary')); expect(roadWidth('motorway')).toBeGreaterThan(roadWidth('residential')); });
});
