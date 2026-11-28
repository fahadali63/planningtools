import { describe, it, expect } from 'vitest';
import { rationalQ, weightedC, circularPipe, rectangularChannel, rainwaterLitres, septicTank, soakPit, sizePipe, detentionVolume } from './hydraulics';
import { websterCycle, planSignal, peakHour, totalPcu, stoppingSightDistance, minRadius, superelevationFor, losFromThresholds, websterDelay } from './traffic';
import { cutFillGrid, materialQuantities, constructionCost, convertEng } from './construction';
import { housingDemand, densityYield, affordability, landUseBreakdown, checkPct, plotSchedule, ahp, weightedScores } from './planning';
import { feasibility, breakEvenPriceFactor, sensitivity } from './feasibility';

describe('hydraulics', () => {
  it('Rational method: C=0.5, i=50 mm/h, A=10 ha gives 0.694 m3/s', () => {
    expect(rationalQ(0.5, 50, 10)).toBeCloseTo(0.69444, 4);
  });
  it('weighted C of 2 ha @0.9 and 2 ha @0.3 = 0.6', () => {
    expect(weightedC([{ name: 'roof', areaHa: 2, C: 0.9 }, { name: 'lawn', areaHa: 2, C: 0.3 }])).toBeCloseTo(0.6, 9);
  });
  it("Manning full pipe D=1 m, n=0.013, S=0.001 gives Q = 0.758 m3/s, V = 0.965 m/s", () => {
    const r = circularPipe(1, 0.013, 0.001);
    expect(r.Q).toBeCloseTo(0.758, 3);
    expect(r.V).toBeCloseTo(0.9654, 3);
  });
  it('half-full pipe has the same velocity as full pipe', () => {
    const full = circularPipe(0.6, 0.013, 0.002, 1);
    const half = circularPipe(0.6, 0.013, 0.002, 0.5);
    expect(half.V).toBeCloseTo(full.V, 6);
    expect(half.Q).toBeCloseTo(full.Q / 2, 6);
  });
  it('rectangular channel b=2, y=1, n=0.015, S=0.001 gives Q = 2.656 m3/s', () => {
    expect(rectangularChannel(2, 1, 0.015, 0.001).Q).toBeCloseTo(2.6561, 3);
  });
  it('sizes the smallest pipe that carries the flow', () => {
    const r = sizePipe(0.5, 0.013, 0.001, [0.3, 0.45, 0.6, 0.9, 1.2]);
    expect(r!.D).toBe(0.9);
  });
  it('rainwater: 100 m2 roof x 600 mm x 0.8 = 48,000 L', () => {
    expect(rainwaterLitres(100, 600, 0.8)).toBe(48000);
  });
  it('detention volume = extra flow x duration', () => {
    expect(detentionVolume(0.2, 0.5, 30)).toBeCloseTo(540, 9);
  });
  it('septic tank and soak pit', () => {
    const s = septicTank({ users: 10, wastewaterLpcd: 100, detentionDays: 1, sludgeLpcy: 30, desludgeYears: 2, freeboardM: 0.3, depthM: 1.5, lengthToWidth: 2 });
    expect(s.volumeM3).toBeCloseTo(1.6, 9);
    expect(s.length / s.width).toBeCloseTo(2, 9);
    expect(soakPit(1000, 50, 1.5).depthM).toBeCloseTo(20 / (Math.PI * 1.5), 9);
  });
});

describe('traffic', () => {
  it('Webster: L = 10 s, Y = 0.6 gives C0 = 50 s', () => {
    expect(websterCycle(10, 0.6)).toBeCloseTo(50, 9);
  });
  it('Webster textbook 2-phase: q 800/1800 & 600/1600 -> Y 0.8194, C0 ~ 110.8 s for L = 10 s', () => {
    const p = planSignal([{ name: 'NS', flow: 800, saturation: 1800 }, { name: 'EW', flow: 600, saturation: 1600 }], 5, 3);
    expect(p.Y).toBeCloseTo(0.81944, 4);
    expect(p.C0).toBeCloseTo(110.77, 1);
    expect(p.effectiveGreen.reduce((s, g) => s + g, 0)).toBeCloseTo(p.cycle - 10, 9);
  });
  it('rejects Y >= 1', () => {
    expect(() => websterCycle(10, 1.1)).toThrow();
  });
  it('delay is infinite when over capacity', () => {
    expect(websterDelay(90, 0.4, 1.05, 0.2)).toBe(Infinity);
  });
  it('peak hour and PHF', () => {
    const r = peakHour([100, 120, 150, 130, 160, 90]);
    expect(r.phv).toBe(560);
    expect(r.phf).toBeCloseTo(560 / 640, 9);
  });
  it('PCU total', () => {
    expect(totalPcu([{ name: 'car', count: 100, pcu: 1 }, { name: 'bus', count: 10, pcu: 3 }])).toBe(130);
  });
  it('SSD at 80 km/h, t=2.5 s, f=0.35 = 127.6 m', () => {
    expect(stoppingSightDistance(80, 2.5, 0.35).ssd).toBeCloseTo(127.59, 1);
  });
  it('min radius at 80 km/h, e=0.07, f=0.15 = 229.1 m and superelevation inverse', () => {
    const R = minRadius(80, 0.07, 0.15);
    expect(R).toBeCloseTo(229.06, 1);
    expect(superelevationFor(80, R, 0.15)).toBeCloseTo(0.07, 9);
  });
  it('LOS lookup', () => {
    const bands = [{ los: 'A', max: 10 }, { los: 'B', max: 20 }, { los: 'C', max: 35 }];
    expect(losFromThresholds(15, bands)).toBe('B');
    expect(losFromThresholds(99, bands)).toBe('F');
  });
});

describe('construction', () => {
  it('cut and fill on a flat 2x2 grid 1 m above target = cell area', () => {
    const r = cutFillGrid([[11, 11], [11, 11]], 10, 10, 10);
    expect(r.cut).toBe(100);
    expect(r.fill).toBe(0);
  });
  it('transition cell: corners +1,+1,-1,-1 on 10x10 gives cut 25, fill 25', () => {
    const r = cutFillGrid([[11, 11], [9, 9]], 10, 10, 10);
    expect(r.cut).toBeCloseTo(25, 9);
    expect(r.fill).toBeCloseTo(25, 9);
    expect(r.net).toBeCloseTo(0, 9);
  });
  it('materials scale with area and wastage', () => {
    const q = materialQuantities(1000, { cement: { perSqft: 0.4, unit: 'bags' } }, 5);
    expect(q[0].qty).toBeCloseTo(420, 9);
  });
  it('cost totals', () => {
    const c = constructionCost({ coveredSqft: 1000, greyRate: 3000, finishRate: 2000, roadsRft: 0, roadRate: 0, servicesRft: 0, servicesRate: 0, contingencyPct: 10, feesPct: 0 });
    expect(c.total).toBe(5_500_000);
  });
  it('engineering units', () => {
    expect(convertEng('flow', 1, 'cusec (ft³/s)', 'L/s')).toBeCloseTo(28.3168, 3);
    expect(convertEng('pressure', 1, 'bar', 'psi')).toBeCloseTo(14.5038, 3);
    expect(convertEng('speed', 36, 'km/h', 'm/s')).toBeCloseTo(10, 9);
  });
});

describe('planning', () => {
  it('housing demand', () => {
    const r = housingDemand(60000, 6, 5, 8000, 10);
    expect(r.households).toBe(10000);
    expect(r.stockNeeded).toBeCloseTo(10526.3158, 3);
    expect(r.newUnits).toBeCloseTo(2526.3158, 3);
  });
  it('density', () => {
    const r = densityYield({ population: 1000, dwellings: 200, grossAcres: 10, netResidentialAcres: 5, plotSqft: 18000, far: 4, unitSqft: 1200, efficiencyPct: 75 });
    expect(r.grossPersonsPerAcre).toBe(100);
    expect(r.netDuPerAcre).toBe(40);
    expect(r.apartments).toBe(45);
  });
  it('affordability with zero interest', () => {
    const r = affordability(100000, 30, 500000, 0, 10, 5_000_000);
    expect(r.loan).toBe(3_600_000);
    expect(r.price).toBe(4_100_000);
    expect(r.gap).toBe(900_000);
  });
  it('land use breakdown and check', () => {
    const b = landUseBreakdown([{ key: 'res', label: 'Residential', area: 60, saleable: true }, { key: 'open', label: 'Open', area: 7, saleable: false }, { key: 'roads', label: 'Roads', area: 33, saleable: false }]);
    expect(b.saleablePct).toBe(60);
    expect(checkPct(7, { min: 7 })).toBe('pass');
    expect(checkPct(6.9, { min: 7 })).toBe('fail');
    expect(checkPct(11, { max: 10 })).toBe('fail');
  });
  it('plot schedule', () => {
    const s = plotSchedule([{ name: '5 marla', sizeMarla: 5, count: 100 }, { name: '10 marla', sizeMarla: 10, count: 50 }], 225, 100);
    expect(s.totalMarla).toBe(1000);
    expect(s.saleablePctOfScheme).toBe(50);
  });
  it('AHP classic 3x3 example: weights 0.637/0.258/0.105, CR about 0.033', () => {
    const r = ahp([[1, 3, 5], [1 / 3, 1, 3], [1 / 5, 1 / 3, 1]]);
    expect(r.weights[0]).toBeCloseTo(0.637, 3);
    expect(r.weights[1]).toBeCloseTo(0.258, 3);
    expect(r.weights[2]).toBeCloseTo(0.105, 3);
    expect(r.CR).toBeCloseTo(0.033, 2);
    expect(weightedScores([0.5, 0.5], [[10, 0]])[0]).toBe(5);
  });
});

describe('feasibility', () => {
  const base = { landCost: 100, devCost: 0, devMonths: 1, feesCost: 0, marketingPct: 0, plots: [{ name: 'A', count: 1, price: 110 }], salesStartMonth: 12, salesMonths: 1, discountRateAnnualPct: 10 };
  it('one sale after 12 months at 10%/yr: NPV = 0, IRR = 10%', () => {
    const r = feasibility(base);
    expect(r.NPV).toBeCloseTo(0, 6);
    expect(r.irrAnnual!).toBeCloseTo(0.1, 6);
    expect(r.profit).toBe(10);
  });
  it('break-even price factor is 1 for that case', () => {
    expect(breakEvenPriceFactor(base)!).toBeCloseTo(1, 6);
  });
  it('sensitivity grid size', () => {
    const s = sensitivity(base);
    expect(s.length).toBe(4);
    expect(s[0].cells.length).toBe(5);
  });
});
