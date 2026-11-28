import { describe, it, expect } from 'vitest';
import { corridor, stepCorridor, crowd, stepCrowd, rng, growthWorld, stepGrowth, assign, bpr } from './models';
import { inundate } from '../tools/flood-inundation';

describe('simulation models', () => {
  it('corridor: vehicles enter, move and leave', () => {
    const c = corridor(100, 5, 0.2, 1200, [], 2);
    for (let i = 0; i < 600; i++) stepCorridor(c);
    expect(c.passed).toBeGreaterThan(100);
    expect(c.occ.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(100);
  });
  it('corridor: a permanent red stops everything downstream', () => {
    const c = corridor(60, 5, 0, 1800, [{ at: 30, cycle: 100, green: 0, offset: 0 }], 2);
    for (let i = 0; i < 300; i++) stepCorridor(c);
    expect(c.passed).toBe(0);
  });
  it('crowd: everyone leaves an open room', () => {
    const W = 12, H = 8, wall = new Uint8Array(W * H);
    for (let x = 0; x < W; x++) { wall[x] = 1; wall[(H - 1) * W + x] = 1; }
    for (let y = 0; y < H; y++) { wall[y * W] = 1; wall[y * W + W - 1] = 1; }
    wall[4 * W + W - 1] = 0;
    const c = crowd(W, H, wall, [[W - 1, 4]], 20, 4);
    const r = rng(1);
    for (let i = 0; i < 300; i++) stepCrowd(c, r);
    expect(c.agents.every((a) => a.out)).toBe(true);
  });
  it('urban growth only adds built cells and never builds on water', () => {
    const g = growthWorld(40); const r = rng(5); const b0 = g.built.reduce((a, b) => a + b, 0);
    for (let i = 0; i < 20; i++) stepGrowth(g, r, 0.4, 1, 1);
    expect(g.history[19]).toBeGreaterThan(b0);
    for (let k = 0; k < g.built.length; k++) if (g.water[k]) expect(g.built[k]).toBe(0);
  });
  it('assignment splits demand between two equal routes', () => {
    const r = assign([{ from: 'A', to: 'B', t0: 10, cap: 1000 }, { from: 'A', to: 'C', t0: 5, cap: 1000 }, { from: 'C', to: 'B', t0: 5, cap: 1000 }], [{ from: 'A', to: 'B', demand: 2000 }]);
    expect(r.flow[0]).toBeCloseTo(1000, -1); expect(r.flow[1]).toBeCloseTo(1000, -1);
    expect(bpr(10, 1000, 1000)).toBeCloseTo(11.5);
  });
  it('connected inundation leaves an isolated hollow dry', () => {
    const g = [[1, 1, 1, 1, 1], [1, 0, 1, 0.5, 1], [1, 1, 1, 1, 1]];
    const w = inundate(g, 0.8, true);
    expect(w[1][1]).toBe(true); expect(w[1][3]).toBe(false);
    expect(inundate(g, 0.8, false)[1][3]).toBe(true);
  });
});
