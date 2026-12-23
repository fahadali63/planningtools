// Learning from a table: ridge regression and a regression forest, tested on rows they have not seen. Pure functions, seeded.
type Tree = { f: number; cut: number; l: Tree; r: Tree } | { v: number };
export interface Model { predict: (row: number[]) => number }
const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/** Straight-line model on standardised inputs, with a small ridge term that keeps related inputs stable. */
export function linear(X: number[][], y: number[], ridge = 1): Model & { weights: number[] } {
  const p = X[0].length, mx = Array.from({ length: p }, (_, j) => mean(X.map((r) => r[j]))), sd = mx.map((m, j) => Math.sqrt(mean(X.map((r) => (r[j] - m) ** 2))) || 1), my = mean(y), Z = X.map((r) => r.map((v, j) => (v - mx[j]) / sd[j]));
  const A = mx.map((_, i) => [...mx.map((__, j) => Z.reduce((s, r) => s + r[i] * r[j], 0) + (i === j ? ridge : 0)), Z.reduce((s, r, k) => s + r[i] * (y[k] - my), 0)]);
  for (let i = 0; i < p; i++) { let b = i; for (let k = i; k < p; k++) if (Math.abs(A[k][i]) > Math.abs(A[b][i])) b = k; [A[i], A[b]] = [A[b], A[i]]; for (let k = 0; k < p; k++) if (k !== i) { const q = A[k][i] / A[i][i]; for (let j = i; j <= p; j++) A[k][j] -= q * A[i][j]; } }
  const weights = A.map((r, i) => r[p] / r[i]); return { weights, predict: (r) => my + r.reduce((s, v, j) => s + (weights[j] * (v - mx[j])) / sd[j], 0) };
}
function grow(X: number[][], y: number[], idx: number[], rand: () => number, tries: number, depth: number): Tree {
  const m = idx.reduce((s, i) => s + y[i], 0) / idx.length; if (idx.length < 6 || depth > 14) return { v: m };
  let best = 1e-9, f = -1, cut = 0; const p = X[0].length, all = Array.from({ length: p }, (_, i) => i); for (let i = 0; i < tries; i++) { const j = i + Math.floor(rand() * (p - i)); [all[i], all[j]] = [all[j], all[i]]; }
  for (const j of all.slice(0, tries)) { const s = [...idx].sort((a, b) => X[a][j] - X[b][j]), n = s.length, total = m * n; let left = 0; for (let k = 0; k < n - 3; k++) { left += y[s[k]]; if (k < 2 || X[s[k]][j] === X[s[k + 1]][j]) continue; const a = k + 1, gain = left ** 2 / a + (total - left) ** 2 / (n - a) - total ** 2 / n; if (gain > best) { best = gain; f = j; cut = (X[s[k]][j] + X[s[k + 1]][j]) / 2; } } }
  if (f < 0) return { v: m }; const l = idx.filter((i) => X[i][f] <= cut), r = idx.filter((i) => X[i][f] > cut); return l.length && r.length ? { f, cut, l: grow(X, y, l, rand, tries, depth + 1), r: grow(X, y, r, rand, tries, depth + 1) } : { v: m };
}
/** Random forest for numbers (Breiman 2001): every tree sees a random draw of the rows and a third of the inputs at each split. */
export function forest(X: number[][], y: number[], trees = 80, seed = 7): Model {
  const rand = rng(seed), n = X.length, tries = Math.max(1, Math.ceil(X[0].length / 3)), all = Array.from({ length: trees }, () => grow(X, y, Array.from({ length: n }, () => Math.floor(rand() * n)), rand, tries, 0));
  return { predict: (r) => mean(all.map((t) => { while ('f' in t) t = r[t.f] <= t.cut ? t.l : t.r; return t.v; })) };
}
export interface Score { r2: number; mae: number; predicted: number[] }
/** Splits the rows into `k` parts and predicts each part with a model that never saw it. Rows with the same group stay together. */
export function crossCheck(X: number[][], y: number[], groups: string[], make: (X: number[][], y: number[]) => Model, k = 5, seed = 3): Score {
  const rand = rng(seed), names = [...new Set(groups)].map((g) => [rand(), g] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]), part = new Map(names.map((g, i) => [g, i % k])), predicted = new Array<number>(y.length).fill(NaN);
  for (let f = 0; f < k; f++) { const tr = y.map((_, i) => i).filter((i) => part.get(groups[i]) !== f), te = y.map((_, i) => i).filter((i) => part.get(groups[i]) === f); if (!te.length || !tr.length) continue; const m = make(tr.map((i) => X[i]), tr.map((i) => y[i])); for (const i of te) predicted[i] = m.predict(X[i]); }
  const my = mean(y), res = y.reduce((s, v, i) => s + (v - predicted[i]) ** 2, 0), tot = y.reduce((s, v) => s + (v - my) ** 2, 0); return { r2: tot ? 1 - res / tot : 0, mae: mean(y.map((v, i) => Math.abs(v - predicted[i]))), predicted };
}
/** How much the average error grows when one input is shuffled, as a share of all inputs. */
export function importance(m: Model, X: number[][], y: number[], seed = 5): number[] {
  const err = (Q: number[][]) => mean(Q.map((r, i) => Math.abs(m.predict(r) - y[i]))), base = err(X), rand = rng(seed), up = X[0].map((_, j) => { const c = X.map((r) => r[j]); for (let i = c.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); [c[i], c[k]] = [c[k], c[i]]; } return Math.max(0, err(X.map((r, i) => r.map((v, q) => (q === j ? c[i] : v)))) - base); }), t = up.reduce((a, b) => a + b, 0); return up.map((u) => (t ? u / t : 0));
}
