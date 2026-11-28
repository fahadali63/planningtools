import { describe, it, expect } from 'vitest';
import { DEFAULT_CLASSES, idmAccel, lightFor, Simulation, summarize, rng, APPROACH, type SimConfig } from './engine';

const car = DEFAULT_CLASSES.find((c) => c.id === 'car')!;
const base: SimConfig = {
  arms: { N: { volume: 600, lanes: 2 }, S: { volume: 600, lanes: 2 }, E: { volume: 400, lanes: 2 }, W: { volume: 400, lanes: 2 } },
  mix: { motorcycle: 30, car: 50, rickshaw: 10, bus: 5, truck: 5 }, classes: DEFAULT_CLASSES,
  cycle: 90, greenNS: 40, greenEW: 36, amber: 3, seed: 42,
};

describe('IDM', () => {
  it('free road from rest accelerates at a_max', () => {
    expect(idmAccel(car, 0, Infinity, 0)).toBeCloseTo(car.a, 9);
  });
  it('at desired speed on a free road acceleration is zero', () => {
    expect(idmAccel(car, car.v0, Infinity, 0)).toBeCloseTo(0, 9);
  });
  it('brakes when close to a stopped obstacle', () => {
    expect(idmAccel(car, 10, 5, 10)).toBeLessThan(-car.b);
  });
});

describe('signal', () => {
  it('NS green at t=0, EW red at t=0; EW green after NS green + amber + all-red', () => {
    expect(lightFor('N', 0, base)).toBe('green');
    expect(lightFor('E', 0, base)).toBe('red');
    expect(lightFor('N', 41, base)).toBe('amber');
    const allRed = (90 - 40 - 36 - 6) / 2;
    expect(lightFor('E', 43 + allRed + 0.1, base)).toBe('green');
  });
});

describe('simulation', () => {
  it('seeded random generator repeats', () => {
    const a = rng(7), b = rng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('no vehicle crosses the stop line on red during a long red', () => {
    const sim = new Simulation({ ...base, greenNS: 1, greenEW: 80, amber: 1, cycle: 90 });
    sim.run(5);
    const t0 = sim.t;
    const before = new Set(sim.vehicles.filter((v) => (v.arm === 'N' || v.arm === 'S') && v.passedStop).map((v) => v.id));
    for (let i = 0; i < 400; i++) {
      sim.step(0.1);
      for (const v of sim.vehicles) if ((v.arm === 'N' || v.arm === 'S') && v.passedStop && !before.has(v.id) && sim.t - t0 > 6 && sim.t < 85) throw new Error('ran a red light');
    }
    expect(sim.vehicles.some((v) => v.arm === 'N' && v.x < APPROACH && v.v < 0.5)).toBe(true);
  });
  it('vehicles never overlap in a lane', () => {
    const sim = new Simulation(base);
    for (let i = 0; i < 3000; i++) {
      sim.step(0.1);
      for (const arm of ['N', 'E', 'S', 'W'] as const) for (let l = 0; l < 2; l++) {
        const lane = sim.laneVehicles(arm, l);
        for (let k = 1; k < lane.length; k++) expect(lane[k - 1].x - lane[k - 1].cls.length - lane[k].x).toBeGreaterThan(-0.5);
      }
    }
  });
  it('produces throughput close to demand when under capacity and repeats with the same seed', () => {
    const a = new Simulation(base); a.run(1800);
    const b = new Simulation(base); b.run(1800);
    const sa = summarize(a), sb = summarize(b);
    expect(sa.exited).toBe(sb.exited);
    expect(sa.throughputVph).toBeGreaterThan(1500);
    expect(sa.throughputVph).toBeLessThan(2400);
    expect(sa.avgDelay).toBeGreaterThan(0);
  });
});
