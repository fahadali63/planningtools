// Traffic engineering. Standard formulas (Webster 1958, HCM-style LOS lookup, geometric design).

export interface Approach { name: string; flow: number; saturation: number } // veh or pcu per hour; critical lane group

/** Webster optimum cycle: C0 = (1.5 L + 5) / (1 - Y), Y = sum of critical flow ratios. */
export function websterCycle(lostTimeS: number, Y: number): number {
  if (!(Y > 0)) throw new Error('Sum of flow ratios Y must be more than zero.');
  if (Y >= 1) throw new Error('Y must be below 1: the junction is over capacity for any cycle.');
  return (1.5 * lostTimeS + 5) / (1 - Y);
}

export interface PhasePlan {
  y: number[]; Y: number; C0: number; cycle: number; effectiveGreen: number[]; actualGreen: number[]; lambda: number[]; x: number[]; capacity: number[]; delay: number[];
}

/**
 * Plan a fixed-time signal. Effective greens split in proportion to y: g_i = (y_i / Y)(C - L).
 * Actual green = effective green + lost time per phase - amber (all lost time assigned evenly).
 * Delay: Webster's formula d = C(1-l)^2 / (2(1 - l x)) + x^2 / (2 q (1 - x)) - 0.65 (C / q^2)^(1/3) x^(2 + 5 l).
 */
export function planSignal(approaches: Approach[], lostPerPhaseS: number, amberS: number, cycleOverride?: number | null, minCycle = 25, maxCycle = 180): PhasePlan {
  if (approaches.length < 2) throw new Error('Enter at least two phases.');
  for (const a of approaches) {
    if (!(a.flow >= 0)) throw new Error('Flows must be zero or more.');
    if (!(a.saturation > 0)) throw new Error('Saturation flow must be more than zero.');
  }
  const y = approaches.map((a) => a.flow / a.saturation);
  const Y = y.reduce((s, v) => s + v, 0);
  const L = lostPerPhaseS * approaches.length;
  const C0 = websterCycle(L, Y);
  let cycle = cycleOverride && cycleOverride > 0 ? cycleOverride : Math.min(maxCycle, Math.max(minCycle, Math.ceil(C0 / 5) * 5));
  if (cycle <= L) throw new Error('Cycle must be longer than the total lost time.');
  const G = cycle - L;
  const effectiveGreen = y.map((v) => (v / Y) * G);
  const actualGreen = effectiveGreen.map((g) => g + lostPerPhaseS - amberS);
  const lambda = effectiveGreen.map((g) => g / cycle);
  const capacity = approaches.map((a, i) => a.saturation * lambda[i]);
  const x = approaches.map((a, i) => (capacity[i] > 0 ? a.flow / capacity[i] : 0));
  const delay = approaches.map((a, i) => websterDelay(cycle, lambda[i], x[i], a.flow / 3600));
  return { y, Y, C0, cycle, effectiveGreen, actualGreen, lambda, x, capacity, delay };
}

/** Webster average delay per vehicle (s). q in veh/s. Returns Infinity for x >= 1. */
export function websterDelay(C: number, lambda: number, x: number, q: number): number {
  if (x >= 1) return Infinity;
  if (q <= 0) return (C * (1 - lambda) ** 2) / (2 * (1 - lambda * x));
  const d1 = (C * (1 - lambda) ** 2) / (2 * (1 - lambda * x));
  const d2 = (x * x) / (2 * q * (1 - x));
  const d3 = 0.65 * Math.pow(C / (q * q), 1 / 3) * Math.pow(x, 2 + 5 * lambda);
  return Math.max(0, d1 + d2 - d3);
}

export interface LosBand { los: string; max: number } // upper bound (inclusive) of the measure

/** Look up a level of service from ascending thresholds. */
export function losFromThresholds(value: number, bands: LosBand[]): string {
  for (const b of bands) if (value <= b.max) return b.los;
  return bands.length ? 'F' : '-';
}

export interface ClassCount { name: string; count: number; pcu: number }

export function totalPcu(counts: ClassCount[]): number {
  return counts.reduce((s, c) => {
    if (c.count < 0 || c.pcu < 0) throw new Error('Counts and PCU factors must be zero or more.');
    return s + c.count * c.pcu;
  }, 0);
}

/** Peak hour from consecutive 15-minute counts: PHV = max rolling 4-interval sum, PHF = PHV / (4 x peak 15-min). */
export function peakHour(counts15: number[]) {
  if (counts15.length < 4) throw new Error('Enter at least four 15-minute counts (one hour).');
  if (counts15.some((c) => !(c >= 0))) throw new Error('Counts must be zero or more.');
  let best = -1, start = 0;
  for (let i = 0; i + 4 <= counts15.length; i++) {
    const s = counts15[i] + counts15[i + 1] + counts15[i + 2] + counts15[i + 3];
    if (s > best) { best = s; start = i; }
  }
  const window = counts15.slice(start, start + 4);
  const peak15 = Math.max(...window);
  return { startIndex: start, phv: best, peak15, phf: peak15 > 0 ? best / (4 * peak15) : 0 };
}

/** Stopping sight distance (m): SSD = 0.278 V t + V^2 / (254 (f + G)). V km/h, t s, G as decimal (+ up, - down). */
export function stoppingSightDistance(Vkmh: number, tS: number, f: number, G = 0): { lag: number; braking: number; ssd: number } {
  if (!(Vkmh > 0)) throw new Error('Design speed must be more than zero.');
  if (!(f + G > 0)) throw new Error('Friction plus grade must be more than zero.');
  const lag = 0.278 * Vkmh * tS;
  const braking = (Vkmh * Vkmh) / (254 * (f + G));
  return { lag, braking, ssd: lag + braking };
}

/** Minimum curve radius (m): R = V^2 / (127 (e + f)). */
export function minRadius(Vkmh: number, e: number, f: number): number {
  if (!(e + f > 0)) throw new Error('Superelevation plus side friction must be more than zero.');
  return (Vkmh * Vkmh) / (127 * (e + f));
}

/** Superelevation needed for a given radius: e = V^2 / (127 R) - f. */
export function superelevationFor(Vkmh: number, R: number, f: number): number {
  if (!(R > 0)) throw new Error('Radius must be more than zero.');
  return (Vkmh * Vkmh) / (127 * R) - f;
}
