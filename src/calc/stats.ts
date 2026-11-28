// Sample size. Standard formulas.

/** Yamane (1967): n = N / (1 + N e^2). Rounded up. */
export function yamane(N: number, e: number): number {
  if (!(N > 0)) throw new Error('Population size must be more than zero.');
  if (!(e > 0 && e < 1)) throw new Error('Margin of error must be between 0 and 1 (e.g. 0.05).');
  return Math.ceil(N / (1 + N * e * e));
}

/** z value for common confidence levels (two-tailed, standard normal table). */
export function zFor(confidence: number): number {
  const table: Record<string, number> = { '0.8': 1.2816, '0.85': 1.4395, '0.9': 1.6449, '0.95': 1.96, '0.98': 2.3263, '0.99': 2.5758 };
  const key = String(confidence);
  if (table[key] === undefined) throw new Error('Choose 80, 85, 90, 95, 98 or 99% confidence.');
  return table[key];
}

/** Cochran (1977) for proportions: n0 = z^2 p (1-p) / e^2. Unrounded. */
export function cochranN0(z: number, p: number, e: number): number {
  if (!(p >= 0 && p <= 1)) throw new Error('Proportion p must be between 0 and 1.');
  if (!(e > 0 && e < 1)) throw new Error('Margin of error must be between 0 and 1.');
  return (z * z * p * (1 - p)) / (e * e);
}

/** Finite population correction: n = n0 / (1 + (n0 - 1) / N). */
export function finiteCorrection(n0: number, N: number): number {
  if (!(N > 0)) throw new Error('Population size must be more than zero.');
  return n0 / (1 + (n0 - 1) / N);
}

export function cochran(z: number, p: number, e: number, N?: number | null) {
  const n0 = cochranN0(z, p, e);
  const nAdj = N && N > 0 ? finiteCorrection(n0, N) : null;
  return { n0, n0Rounded: Math.ceil(n0), nAdjusted: nAdj, nAdjustedRounded: nAdj !== null ? Math.ceil(nAdj) : null };
}
