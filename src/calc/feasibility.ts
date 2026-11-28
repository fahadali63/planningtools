// Housing scheme financial feasibility: monthly cash flow, NPV, IRR, payback, break-even, sensitivity.
import { npv, irr, payback } from './finance';

export interface PlotMix { name: string; count: number; price: number }

export interface FeasInput {
  landCost: number;          // paid at month 0
  devCost: number;           // spread evenly over development months
  devMonths: number;
  feesCost: number;          // approvals, NOC, conversion fees at month 0
  marketingPct: number;      // % of revenue, paid as sales happen
  plots: PlotMix[];
  salesStartMonth: number;   // month the first sale is recorded
  salesMonths: number;       // sales spread evenly over these months
  discountRateAnnualPct: number;
}

export function feasibility(i: FeasInput, priceFactor = 1, costFactor = 1) {
  if (!(i.devMonths >= 1 && i.salesMonths >= 1)) throw new Error('Development and sales periods must be at least 1 month.');
  if (i.salesStartMonth < 0) throw new Error('Sales start month cannot be negative.');
  for (const v of [i.landCost, i.devCost, i.feesCost, i.marketingPct]) if (!(v >= 0)) throw new Error('Costs must be zero or more.');
  const revenue = i.plots.reduce((s, p) => s + p.count * p.price, 0) * priceFactor;
  const horizon = Math.max(i.devMonths, i.salesStartMonth + i.salesMonths);
  const inflow = Array(horizon + 1).fill(0);
  const outflow = Array(horizon + 1).fill(0);
  outflow[0] += (i.landCost + i.feesCost) * costFactor;
  for (let m = 1; m <= i.devMonths; m++) outflow[m] += (i.devCost * costFactor) / i.devMonths;
  for (let k = 0; k < i.salesMonths; k++) {
    const m = i.salesStartMonth + k;
    const sale = revenue / i.salesMonths;
    inflow[m] += sale;
    outflow[m] += (sale * i.marketingPct) / 100;
  }
  const net = inflow.map((v, m) => v - outflow[m]);
  const cumulative: number[] = [];
  net.reduce((s, v) => { cumulative.push(s + v); return s + v; }, 0);
  const totalCost = outflow.reduce((s, v) => s + v, 0);
  const profit = revenue - totalCost;
  const rm = Math.pow(1 + i.discountRateAnnualPct / 100, 1 / 12) - 1;
  const NPV = npv(rm, net);
  const irrM = irr(net);
  const irrAnnual = irrM === null ? null : Math.pow(1 + irrM, 12) - 1;
  const pb = payback(net);
  return { revenue, totalCost, profit, marginPct: revenue > 0 ? (profit / revenue) * 100 : 0, inflow, outflow, net, cumulative, NPV, irrMonthly: irrM, irrAnnual, paybackMonths: pb, monthlyRate: rm };
}

/** Price multiplier that gives NPV = 0 (bisection). */
export function breakEvenPriceFactor(i: FeasInput): number | null {
  const f = (k: number) => feasibility(i, k, 1).NPV;
  let lo = 0, hi = 5;
  if (f(lo) > 0 || f(hi) < 0) return null;
  for (let it = 0; it < 100; it++) {
    const m = (lo + hi) / 2;
    if (f(m) > 0) hi = m; else lo = m;
  }
  return (lo + hi) / 2;
}

export function sensitivity(i: FeasInput, priceSteps = [-20, -10, 0, 10, 20], costSteps = [-10, 0, 10, 20]) {
  return costSteps.map((c) => ({ costPct: c, cells: priceSteps.map((p) => ({ pricePct: p, npv: feasibility(i, 1 + p / 100, 1 + c / 100).NPV })) }));
}
