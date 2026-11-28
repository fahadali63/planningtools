// Population projection. Standard formulas (textbook demographic methods).

export interface CensusPoint { year: number; pop: number }

function sorted(points: CensusPoint[]): CensusPoint[] {
  const p = [...points].filter((d) => Number.isFinite(d.year) && Number.isFinite(d.pop)).sort((a, b) => a.year - b.year);
  if (p.length < 2) throw new Error('Enter at least two census years.');
  if (p.some((d) => d.pop <= 0)) throw new Error('Population must be more than zero.');
  for (let i = 1; i < p.length; i++) if (p[i].year === p[i - 1].year) throw new Error('Census years must be different.');
  return p;
}

/** Arithmetic: P_t = P_last + k (t - t_last), k = average absolute increase per year over all intervals. */
export function arithmeticRate(points: CensusPoint[]): number {
  const p = sorted(points);
  const first = p[0];
  const last = p[p.length - 1];
  return (last.pop - first.pop) / (last.year - first.year);
}

/** Geometric: P_t = P_last (1 + r)^(t - t_last), r = (P_last / P_first)^(1/n) - 1. */
export function geometricRate(points: CensusPoint[]): number {
  const p = sorted(points);
  const first = p[0];
  const last = p[p.length - 1];
  return Math.pow(last.pop / first.pop, 1 / (last.year - first.year)) - 1;
}

/** Exponential: P_t = P_last e^(r (t - t_last)), r = ln(P_last / P_first) / n. */
export function exponentialRate(points: CensusPoint[]): number {
  const p = sorted(points);
  const first = p[0];
  const last = p[p.length - 1];
  return Math.log(last.pop / first.pop) / (last.year - first.year);
}

export interface LogisticParams { K: number; a: number; b: number; t0: number }

/**
 * Logistic (three equally spaced censuses, Pearl-Reed / standard textbook method):
 * K = (2 P0 P1 P2 - P1^2 (P0 + P2)) / (P0 P2 - P1^2)
 * P(t) = K / (1 + m e^(-b (t - t0))), m = (K - P0)/P0, b = (1/n) ln( P1 (K - P0) / (P0 (K - P1)) )
 * Uses the last three censuses; they must be equally spaced.
 */
export function logisticParams(points: CensusPoint[]): LogisticParams | null {
  const p = sorted(points);
  if (p.length < 3) return null;
  const [c0, c1, c2] = p.slice(-3);
  const n = c1.year - c0.year;
  if (Math.abs(c2.year - c1.year - n) > 1e-9) return null;
  const P0 = c0.pop, P1 = c1.pop, P2 = c2.pop;
  const denom = P0 * P2 - P1 * P1;
  if (Math.abs(denom) < 1e-9) return null;
  const K = (2 * P0 * P1 * P2 - P1 * P1 * (P0 + P2)) / denom;
  if (!(K > P2)) return null; // growth not slowing: logistic not applicable
  const m = (K - P0) / P0;
  const b = (1 / n) * Math.log((P1 * (K - P0)) / (P0 * (K - P1)));
  return { K, a: m, b, t0: c0.year };
}

export function logisticAt(params: LogisticParams, year: number): number {
  return params.K / (1 + params.a * Math.exp(-params.b * (year - params.t0)));
}

export type Method = 'arithmetic' | 'geometric' | 'exponential' | 'logistic';

export interface ProjectionRow { year: number; arithmetic: number; geometric: number; exponential: number; logistic: number | null }

export function project(points: CensusPoint[], targetYear: number, step = 5): { rows: ProjectionRow[]; k: number; r: number; rExp: number; logistic: LogisticParams | null } {
  const p = sorted(points);
  const last = p[p.length - 1];
  if (!(targetYear > last.year)) throw new Error('Target year must be after the last census year.');
  const k = arithmeticRate(p);
  const r = geometricRate(p);
  const rExp = exponentialRate(p);
  const logistic = logisticParams(p);
  const years: number[] = [];
  for (let y = last.year; y < targetYear; y += step) years.push(y);
  years.push(targetYear);
  const rows = years.map((year) => {
    const t = year - last.year;
    return {
      year,
      arithmetic: last.pop + k * t,
      geometric: last.pop * Math.pow(1 + r, t),
      exponential: last.pop * Math.exp(rExp * t),
      logistic: logistic ? logisticAt(logistic, year) : null,
    };
  });
  return { rows, k, r, rExp, logistic };
}
