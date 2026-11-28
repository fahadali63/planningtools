// Housing, density, scheme land use and site selection. Standard formulas.

export function housingDemand(population: number, hhSize: number, vacancyPct: number, existingUnits: number, densityDuPerAcre: number) {
  if (!(population >= 0)) throw new Error('Population must be zero or more.');
  if (!(hhSize > 0)) throw new Error('Household size must be more than zero.');
  if (!(vacancyPct >= 0 && vacancyPct < 100)) throw new Error('Vacancy rate must be from 0 to below 100%.');
  if (!(densityDuPerAcre > 0)) throw new Error('Density must be more than zero.');
  const households = population / hhSize;
  const stockNeeded = households / (1 - vacancyPct / 100);
  const newUnits = Math.max(0, stockNeeded - (existingUnits || 0));
  const landAcres = newUnits / densityDuPerAcre;
  return { households, stockNeeded, newUnits, landAcres, landHa: landAcres * 0.40468564224 };
}

export function densityYield(i: { population: number; dwellings: number; grossAcres: number; netResidentialAcres: number; plotSqft: number; far: number; unitSqft: number; efficiencyPct: number }) {
  if (!(i.grossAcres > 0)) throw new Error('Gross area must be more than zero.');
  const gha = i.grossAcres * 0.40468564224;
  const nha = i.netResidentialAcres * 0.40468564224;
  const totalFloor = i.plotSqft * i.far;
  const saleable = (totalFloor * i.efficiencyPct) / 100;
  return {
    grossPersonsPerAcre: i.population / i.grossAcres,
    grossPersonsPerHa: i.population / gha,
    netPersonsPerAcre: i.netResidentialAcres > 0 ? i.population / i.netResidentialAcres : null,
    netPersonsPerHa: nha > 0 ? i.population / nha : null,
    grossDuPerAcre: i.dwellings / i.grossAcres,
    netDuPerAcre: i.netResidentialAcres > 0 ? i.dwellings / i.netResidentialAcres : null,
    grossDuPerHa: i.dwellings / gha,
    totalFloorSqft: totalFloor,
    saleableSqft: saleable,
    apartments: i.unitSqft > 0 ? Math.floor(saleable / i.unitSqft) : 0,
  };
}

/** Affordable price: loan = PV of (income x share) over term at loan rate; price = loan + deposit. */
export function affordability(monthlyIncome: number, sharePct: number, depositSavings: number, annualRatePct: number, years: number, marketPrice: number) {
  if (!(monthlyIncome >= 0 && sharePct >= 0 && sharePct <= 100)) throw new Error('Check income and share of income.');
  if (!(years > 0)) throw new Error('Loan term must be more than zero.');
  const payment = (monthlyIncome * sharePct) / 100;
  const r = annualRatePct / 100 / 12;
  const n = years * 12;
  const loan = r === 0 ? payment * n : (payment * (1 - Math.pow(1 + r, -n))) / r;
  const price = loan + (depositSavings || 0);
  return { payment, loan, price, gap: marketPrice - price, priceToIncome: monthlyIncome > 0 ? marketPrice / (monthlyIncome * 12) : null };
}

export interface LandUseItem { key: string; label: string; area: number; saleable: boolean }

export function landUseBreakdown(items: LandUseItem[]) {
  const total = items.reduce((s, i) => s + (i.area || 0), 0);
  if (!(total > 0)) throw new Error('Enter at least one area.');
  if (items.some((i) => i.area < 0)) throw new Error('Areas cannot be negative.');
  const rows = items.map((i) => ({ ...i, pct: (i.area / total) * 100 }));
  const saleable = items.filter((i) => i.saleable).reduce((s, i) => s + i.area, 0);
  return { total, rows, saleable, nonSaleable: total - saleable, saleablePct: (saleable / total) * 100 };
}

export type CheckResult = 'pass' | 'fail' | 'n/a';
export function checkPct(actualPct: number, req: { min?: number | null; max?: number | null }): CheckResult {
  if (req.min == null && req.max == null) return 'n/a';
  if (req.min != null && actualPct + 1e-9 < req.min) return 'fail';
  if (req.max != null && actualPct - 1e-9 > req.max) return 'fail';
  return 'pass';
}

export interface PlotCategory { name: string; sizeMarla: number; count: number }
export function plotSchedule(cats: PlotCategory[], marlaSqft: number, schemeAreaKanal?: number | null) {
  if (cats.some((c) => c.sizeMarla < 0 || c.count < 0)) throw new Error('Sizes and counts cannot be negative.');
  const rows = cats.map((c) => ({ ...c, areaMarla: c.sizeMarla * c.count }));
  const totalMarla = rows.reduce((s, r) => s + r.areaMarla, 0);
  const totalPlots = rows.reduce((s, r) => s + r.count, 0);
  const withShare = rows.map((r) => ({ ...r, sharePct: totalMarla > 0 ? (r.areaMarla / totalMarla) * 100 : 0, plotSharePct: totalPlots > 0 ? (r.count / totalPlots) * 100 : 0, areaSqft: r.areaMarla * marlaSqft }));
  const schemeMarla = schemeAreaKanal ? schemeAreaKanal * 20 : null;
  return { rows: withShare, totalMarla, totalKanal: totalMarla / 20, totalSqft: totalMarla * marlaSqft, totalPlots, saleablePctOfScheme: schemeMarla ? (totalMarla / schemeMarla) * 100 : null };
}

// ---------------------------------------------------------------- AHP (Saaty)
export const SAATY_RI = [0, 0, 0, 0.58, 0.9, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49];

/** Priority vector by principal eigenvector (power iteration); lambda max, CI = (l - n)/(n - 1), CR = CI / RI. */
export function ahp(matrix: number[][]) {
  const n = matrix.length;
  if (n < 2) throw new Error('Enter at least two criteria.');
  if (matrix.some((row) => row.length !== n || row.some((v) => !(v > 0)))) throw new Error('Matrix must be square with positive values.');
  let w = Array(n).fill(1 / n);
  for (let it = 0; it < 1000; it++) {
    const nw = matrix.map((row) => row.reduce((s, v, j) => s + v * w[j], 0));
    const sum = nw.reduce((s, v) => s + v, 0);
    const norm = nw.map((v) => v / sum);
    const diff = norm.reduce((s, v, i) => s + Math.abs(v - w[i]), 0);
    w = norm;
    if (diff < 1e-12) break;
  }
  const Aw = matrix.map((row) => row.reduce((s, v, j) => s + v * w[j], 0));
  const lambdaMax = Aw.reduce((s, v, i) => s + v / w[i], 0) / n;
  const CI = n > 1 ? (lambdaMax - n) / (n - 1) : 0;
  const RI = SAATY_RI[n] ?? 1.49;
  const CR = RI > 0 ? CI / RI : 0;
  return { weights: w, lambdaMax, CI, RI, CR };
}

/** Weighted score per site: sum(weight_j x score_ij). */
export function weightedScores(weights: number[], scores: number[][]) {
  return scores.map((row) => row.reduce((s, v, j) => s + v * (weights[j] || 0), 0));
}

/** Per-capita demand: quantity = population x rate. */
export function perCapita(population: number, rate: number) {
  if (!(population >= 0)) throw new Error('Population must be zero or more.');
  return population * rate;
}
