// Finance. Standard formulas (discounted cash flow, annuity).

/** NPV with cash flows at t = 0, 1, 2, ... and rate per period. */
export function npv(rate: number, cashflows: number[]): number {
  return cashflows.reduce((s, cf, t) => s + cf / Math.pow(1 + rate, t), 0);
}

/** IRR by bisection on NPV(r) = 0. Returns null if no sign change in [-0.99, 10]. */
export function irr(cashflows: number[], lo = -0.99, hi = 10): number | null {
  const f = (r: number) => npv(r, cashflows);
  let a = lo, b = hi;
  let fa = f(a), fb = f(b);
  if (Number.isNaN(fa) || Number.isNaN(fb) || fa * fb > 0) {
    // scan for a bracket
    let prev = lo, fprev = f(lo);
    let found = false;
    for (let r = lo + 0.01; r <= hi; r += 0.01) {
      const fr = f(r);
      if (fprev * fr <= 0) { a = prev; b = r; fa = fprev; fb = fr; found = true; break; }
      prev = r; fprev = fr;
    }
    if (!found) return null;
  }
  for (let i = 0; i < 200; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (Math.abs(fm) < 1e-9 || (b - a) / 2 < 1e-12) return m;
    if (fa * fm < 0) { b = m; fb = fm; } else { a = m; fa = fm; }
  }
  return (a + b) / 2;
}

/** Simple payback period (periods, interpolated). Null if never paid back. */
export function payback(cashflows: number[]): number | null {
  let cum = 0;
  for (let t = 0; t < cashflows.length; t++) {
    const prev = cum;
    cum += cashflows[t];
    if (t > 0 && prev < 0 && cum >= 0) return t - 1 + -prev / cashflows[t];
  }
  return cum >= 0 && cashflows[0] >= 0 ? 0 : null;
}

/** Equated monthly instalment: EMI = P r (1+r)^n / ((1+r)^n - 1), r = annual/12. */
export function emi(principal: number, annualRatePct: number, months: number): number {
  if (!(principal >= 0)) throw new Error('Loan amount must be zero or more.');
  if (!(months > 0)) throw new Error('Term must be at least one month.');
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

export interface AmortRow { period: number; opening: number; payment: number; interest: number; principal: number; closing: number }

export function amortization(principal: number, annualRatePct: number, months: number): AmortRow[] {
  const pay = emi(principal, annualRatePct, months);
  const r = annualRatePct / 100 / 12;
  const rows: AmortRow[] = [];
  let bal = principal;
  for (let m = 1; m <= months; m++) {
    const interest = bal * r;
    const princ = Math.min(pay - interest, bal);
    const closing = Math.max(0, bal - princ);
    rows.push({ period: m, opening: bal, payment: pay, interest, principal: princ, closing });
    bal = closing;
  }
  return rows;
}

/** Present value of an annuity: PV = PMT (1 - (1+r)^-n) / r. */
export function annuityPV(payment: number, ratePerPeriod: number, periods: number): number {
  if (ratePerPeriod === 0) return payment * periods;
  return (payment * (1 - Math.pow(1 + ratePerPeriod, -periods))) / ratePerPeriod;
}

/** Monthly rate equivalent to an annual effective rate. */
export function monthlyFromAnnual(annualPct: number): number {
  return Math.pow(1 + annualPct / 100, 1 / 12) - 1;
}

export interface InstalmentPlan {
  price: number; downPct: number; months: number; frequency: 'monthly' | 'quarterly'; balloonPct: number; possessionPct?: number;
}
export interface InstalmentRow { no: number; month: number; label: string; amount: number; cumulative: number }

/** Plot/property instalment schedule: down payment + equal instalments + balloon (no interest). */
export function instalmentSchedule(p: InstalmentPlan): InstalmentRow[] {
  if (!(p.price > 0)) throw new Error('Price must be more than zero.');
  if (p.downPct + p.balloonPct > 100) throw new Error('Down payment plus balloon cannot exceed 100%.');
  const step = p.frequency === 'quarterly' ? 3 : 1;
  const count = Math.floor(p.months / step);
  if (count < 1) throw new Error('Plan length is too short for this frequency.');
  const down = (p.price * p.downPct) / 100;
  const balloon = (p.price * p.balloonPct) / 100;
  const each = (p.price - down - balloon) / count;
  const rows: InstalmentRow[] = [];
  let cum = down;
  rows.push({ no: 0, month: 0, label: 'Down payment', amount: down, cumulative: cum });
  for (let i = 1; i <= count; i++) {
    cum += each;
    rows.push({ no: i, month: i * step, label: `${p.frequency === 'quarterly' ? 'Quarterly' : 'Monthly'} instalment ${i}`, amount: each, cumulative: cum });
  }
  if (balloon > 0) {
    cum += balloon;
    rows.push({ no: count + 1, month: count * step, label: 'Balloon / possession payment', amount: balloon, cumulative: cum });
  }
  return rows;
}
