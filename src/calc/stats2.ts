// Small statistics helpers for the data tools. Pure functions with tests.

/** Parse a pasted column or table of numbers; returns rows of numbers (non-numeric cells dropped). */
export function parseNumbers(text: string): number[][] {
  return text.trim().split(/\r?\n/).map((l) => l.split(/[\s,;\t]+/).map(Number).filter((x) => Number.isFinite(x))).filter((r) => r.length);
}

export const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
export const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };

/** Gumbel (EV1) by the method of moments: x_T = mean + K_T sd, K_T = -(√6/π)(0.5772 + ln(ln(T/(T-1)))). */
export function gumbel(annualMax: number[], T: number) {
  const m = mean(annualMax), s = sd(annualMax);
  const K = -(Math.sqrt(6) / Math.PI) * (0.5772 + Math.log(Math.log(T / (T - 1))));
  return { value: m + K * s, K, mean: m, sd: s };
}

/** Ordinary least squares y = a + b x, with r². */
export function linreg(x: number[], y: number[]) {
  const mx = mean(x), my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  const b = sxy / sxx, a = my - b * mx;
  return { a, b, r2: syy ? (sxy * sxy) / (sxx * syy) : 1 };
}

/** Mann-Kendall S and normal Z (no tie correction). */
export function mannKendall(y: number[]) {
  const n = y.length; let S = 0;
  for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) S += Math.sign(y[j] - y[i]);
  const v = (n * (n - 1) * (2 * n + 5)) / 18;
  const Z = S > 0 ? (S - 1) / Math.sqrt(v) : S < 0 ? (S + 1) / Math.sqrt(v) : 0;
  return { S, Z, significant: Math.abs(Z) > 1.96 };
}

/** Cronbach's alpha for k items (columns) over respondents (rows). */
export function cronbachAlpha(rows: number[][]) {
  const k = Math.min(...rows.map((r) => r.length));
  if (k < 2 || rows.length < 2) return NaN;
  const items = Array.from({ length: k }, (_, j) => rows.map((r) => r[j]));
  const varItems = items.reduce((s, it) => s + sd(it) ** 2, 0);
  const totals = rows.map((r) => r.slice(0, k).reduce((a, b) => a + b, 0));
  return (k / (k - 1)) * (1 - varItems / sd(totals) ** 2);
}

/** Relative importance index RII = sum(W) / (A N), A = highest score. */
export const rii = (scores: number[], A: number) => scores.reduce((s, x) => s + x, 0) / (A * scores.length);

/** Hazen-Williams head loss in metres: hf = 10.67 L Q^1.852 / (C^1.852 D^4.87), Q m³/s, D m. */
export const hazenWilliams = (L: number, Q: number, C: number, D: number) => (10.67 * L * Q ** 1.852) / (C ** 1.852 * D ** 4.87);
