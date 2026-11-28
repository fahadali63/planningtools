import { describe, it, expect } from 'vitest';
import { yamane, cochran, zFor, finiteCorrection } from './stats';
import { npv, irr, payback, emi, amortization, annuityPV, instalmentSchedule } from './finance';
import { project, arithmeticRate, geometricRate, logisticParams, logisticAt } from './population';

describe('sample size', () => {
  it('Yamane N=10,000, e=0.05 gives 385', () => {
    expect(yamane(10000, 0.05)).toBe(385);
  });
  it('Cochran 95%, p=0.5, e=0.05 gives n0 = 384.16 -> 385', () => {
    const r = cochran(zFor(0.95), 0.5, 0.05);
    expect(r.n0).toBeCloseTo(384.16, 2);
    expect(r.n0Rounded).toBe(385);
  });
  it('Cochran with FPC for N=1000 gives 278', () => {
    const r = cochran(1.96, 0.5, 0.05, 1000);
    expect(r.nAdjustedRounded).toBe(278);
    expect(finiteCorrection(384.16, 1000)).toBeCloseTo(277.74, 1);
  });
  it('rejects bad input', () => {
    expect(() => yamane(-5, 0.05)).toThrow();
    expect(() => yamane(100, 1.5)).toThrow();
  });
});

describe('finance', () => {
  it('NPV of -1000, 500, 500, 500 at 10% = 243.43', () => {
    expect(npv(0.1, [-1000, 500, 500, 500])).toBeCloseTo(243.43, 2);
  });
  it('IRR of -1000, 500, 500, 500 = 23.38%', () => {
    expect(irr([-1000, 500, 500, 500])!).toBeCloseTo(0.23375, 4);
  });
  it('IRR of -100, 110 = 10%', () => {
    expect(irr([-100, 110])!).toBeCloseTo(0.1, 8);
  });
  it('payback of -1000, 400, 400, 400 = 2.5 periods', () => {
    expect(payback([-1000, 400, 400, 400])).toBeCloseTo(2.5, 9);
  });
  it('EMI for 1,000,000 at 12% over 12 months = 88,848.79', () => {
    expect(emi(1_000_000, 12, 12)).toBeCloseTo(88848.79, 1);
  });
  it('amortization ends at zero balance', () => {
    const rows = amortization(500000, 15, 60);
    expect(rows[rows.length - 1].closing).toBeCloseTo(0, 4);
  });
  it('annuity PV of 100 for 10 periods at 5% = 772.17', () => {
    expect(annuityPV(100, 0.05, 10)).toBeCloseTo(772.17, 2);
  });
  it('instalment schedule sums to price', () => {
    const rows = instalmentSchedule({ price: 3_000_000, downPct: 20, months: 36, frequency: 'quarterly', balloonPct: 10 });
    expect(rows[rows.length - 1].cumulative).toBeCloseTo(3_000_000, 4);
    expect(rows.length).toBe(1 + 12 + 1);
  });
});

describe('population projection', () => {
  const census = [{ year: 1998, pop: 100000 }, { year: 2017, pop: 150000 }];
  it('arithmetic rate', () => {
    expect(arithmeticRate(census)).toBeCloseTo(50000 / 19, 6);
  });
  it('geometric projection reproduces growth', () => {
    const r = geometricRate(census);
    expect(100000 * Math.pow(1 + r, 19)).toBeCloseTo(150000, 4);
  });
  it('project to 2037 (arithmetic = 150000 + 20k)', () => {
    const p = project(census, 2037, 10);
    const last = p.rows[p.rows.length - 1];
    expect(last.year).toBe(2037);
    expect(last.arithmetic).toBeCloseTo(150000 + (50000 / 19) * 20, 4);
    expect(last.logistic).toBeNull();
  });
  it('logistic: textbook example 40k, 60k, 75k at 10-year spacing gives K = 90,000', () => {
    const pts = [{ year: 2000, pop: 40000 }, { year: 2010, pop: 60000 }, { year: 2020, pop: 75000 }];
    const lp = logisticParams(pts)!;
    expect(lp.K).toBeCloseTo(90000, 3);
    expect(logisticAt(lp, 2010)).toBeCloseTo(60000, 3);
    expect(logisticAt(lp, 2020)).toBeCloseTo(75000, 3);
  });
});
