import { Plus, Trash2 } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { CellInput, NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, missingSource } from '../../components/SourceBadge';
import { Accordion } from '../../components/Accordion';
import { usePersisted } from '../../lib/storage';
import { feasibility, breakEvenPriceFactor, sensitivity, type FeasInput } from '../../calc/feasibility';
import { fmtRs, num, pct, fmt } from '../../lib/format';

const M = 1_000_000;

export default function Feasibility() {
  const [s, set, reset] = usePersisted('feasibility', {
    land: '400', dev: '250', devMonths: '24', fees: '20', marketing: '2', salesStart: '6', salesMonths: '36', rate: '15',
    plots: [['5 marla', '300', '4.5'], ['10 marla', '150', '8.5'], ['1 kanal', '60', '16'], ['Commercial', '20', '25']] as string[][],
  });
  const keys = ['land', 'dev', 'devMonths', 'fees', 'marketing', 'salesStart', 'salesMonths', 'rate'] as const;
  const plotErr = s.plots.some((p) => validateNumber(p[1], { min: 0 }) || validateNumber(p[2], { min: 0 }));
  let error = plotErr ? 'Each plot type needs a count and a price (zero or more).' : keys.map((k) => validateNumber(s[k], { min: k === 'devMonths' || k === 'salesMonths' ? 1 : 0 })).find(Boolean) ?? null;
  const input: FeasInput = {
    landCost: num(s.land) * M, devCost: num(s.dev) * M, devMonths: Math.round(num(s.devMonths)), feesCost: num(s.fees) * M, marketingPct: num(s.marketing),
    plots: s.plots.map((p) => ({ name: p[0], count: num(p[1]), price: num(p[2]) * M })), salesStartMonth: Math.round(num(s.salesStart)), salesMonths: Math.round(num(s.salesMonths)), discountRateAnnualPct: num(s.rate),
  };
  let r: ReturnType<typeof feasibility> | null = null, be: number | null = null, sens: ReturnType<typeof sensitivity> | null = null;
  if (!error) { try { r = feasibility(input); be = breakEvenPriceFactor(input); sens = sensitivity(input); } catch (e) { error = (e as Error).message; } }
  const setP = (i: number, j: number, v: string) => set({ ...s, plots: s.plots.map((p, pi) => (pi === i ? p.map((c, ci) => (ci === j ? v : c)) : p)) });
  const m = (v: number) => `Rs ${fmt(v / M, 1)} m`;
  return (
    <ToolPage id="feasibility" onReset={reset} wide
      intro="Monthly cash flow for a housing scheme: land, development cost, approval fees and marketing against plot sales. Get profit, NPV, IRR, payback, break-even price and a price/cost sensitivity table. All money in Rs million; enter your own costs and prices."
      inputs={<div className="grid gap-5 lg:grid-cols-3">
        <FieldGroup title="Costs (Rs million)">
          <NumberField label="Land cost (month 0)" unit="Rs m" value={s.land} onChange={(v) => set({ ...s, land: v })} />
          <NumberField label="Approvals, NOCs, conversion fees" unit="Rs m" value={s.fees} onChange={(v) => set({ ...s, fees: v })} help="Use the Rules library for fee rates" />
          <NumberField label="Development cost" unit="Rs m" value={s.dev} onChange={(v) => set({ ...s, dev: v })} />
          <NumberField label="Development period" unit="months" value={s.devMonths} onChange={(v) => set({ ...s, devMonths: v })} />
          <NumberField label="Marketing" unit="% of sales" value={s.marketing} onChange={(v) => set({ ...s, marketing: v })} />
        </FieldGroup>
        <div>
          <p className="mb-1 text-xs text-slate-500">Plot mix and prices</p>
          <div className="mb-1 grid grid-cols-[1fr_60px_70px_22px] gap-1.5 text-[10px] text-slate-500"><span>Type</span><span>Count</span><span>Rs m each</span><span /></div>
          <div className="space-y-1.5">{s.plots.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_60px_70px_22px] items-center gap-1.5">
              <input aria-label="Plot type" value={p[0]} onChange={(e) => setP(i, 0, e.target.value)} className="min-w-0 rounded-md border border-navy-950/[0.14] px-2 py-1 text-sm" />
              <CellInput ariaLabel="Count" value={p[1]} onChange={(v) => setP(i, 1, v)} />
              <CellInput ariaLabel="Price" value={p[2]} onChange={(v) => setP(i, 2, v)} />
              <button type="button" aria-label="Remove" onClick={() => set({ ...s, plots: s.plots.filter((_, pi) => pi !== i) })} className="text-slate-400 hover:text-[#b3261e]"><Trash2 size={14} /></button>
            </div>))}</div>
          <button type="button" onClick={() => set({ ...s, plots: [...s.plots, ['', '', '']] })} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-navy-950"><Plus size={14} /> Add plot type</button>
          <p className="mt-1 text-xs text-slate-500">Sample numbers only. Market prices are not in the library.</p>
        </div>
        <FieldGroup title="Timing and discount" cols={1}>
          <NumberField label="First sale in month" unit="month" value={s.salesStart} onChange={(v) => set({ ...s, salesStart: v })} />
          <NumberField label="Sales spread over" unit="months" value={s.salesMonths} onChange={(v) => set({ ...s, salesMonths: v })} />
          <NumberField label="Discount rate" unit="% per year" value={s.rate} onChange={(v) => set({ ...s, rate: v })} />
        </FieldGroup>
      </div>}
      result={<ResultCard title="Financial feasibility" fileName="fpro-feasibility" error={error}
        inputs={[...keys.map((k) => ({ label: k, value: s[k] })), ...s.plots.map((p) => ({ label: p[0], value: `${p[1]} x Rs ${p[2]} m` }))]}
        results={r ? [
          { label: 'NPV', value: m(r.NPV), primary: true, tone: r.NPV >= 0 ? 'good' : 'bad' },
          { label: 'IRR (annual)', value: r.irrAnnual === null ? 'No IRR (no sign change)' : pct(r.irrAnnual * 100, 1), primary: true, tone: r.irrAnnual !== null && r.irrAnnual * 100 >= num(s.rate) ? 'good' : 'bad' },
          { label: 'Profit', value: m(r.profit), primary: true, note: `Margin ${pct(r.marginPct)}`, tone: r.profit >= 0 ? 'good' : 'bad' },
          { label: 'Total revenue', value: m(r.revenue) },
          { label: 'Total cost', value: m(r.totalCost) },
          { label: 'Payback', value: r.paybackMonths === null ? 'Not within the period' : `${fmt(r.paybackMonths, 1)} months` },
          { label: 'Break-even average price', value: be === null ? 'Not found' : `${pct(be * 100, 1)} of entered prices`, note: be === null ? undefined : 'Price level where NPV = 0' },
          { label: 'Peak funding need', value: m(-Math.min(0, ...r.cumulative)) },
        ] : []}
        method="Discounted cash flow (monthly)"
        formula={['net cash flow (month t) = sales - land/fees (t=0) - development/devMonths - marketing % of sales', 'monthly rate = (1 + annual)^(1/12) - 1; NPV = Σ CF_t / (1 + r)^t', 'IRR: rate where NPV = 0 (bisection); annual = (1 + monthly)^12 - 1', 'payback = month when cumulative cash flow turns positive', 'break-even: price multiplier giving NPV = 0']}
        sources={[formulaSource('Discounted cash flow: NPV, IRR, payback'), missingSource('land cost, development cost, prices (user entered)')]}
        assumptions={['Sales are spread evenly; buyers pay in full on sale (use the Instalment tool for payment plans).', 'No taxes, inflation, financing interest or mortgaged-plot release delays.', 'PHS rules require 20% of saleable area to be mortgaged until development is complete; this can delay sales.']}
        extraSheets={r ? [{ name: 'Cash flow', rows: [['Month', 'Inflow', 'Outflow', 'Net', 'Cumulative'], ...r.net.map((n, t) => [t, Math.round(r!.inflow[t]), Math.round(r!.outflow[t]), Math.round(n), Math.round(r!.cumulative[t])])] }, ...(sens ? [{ name: 'Sensitivity', rows: [['Cost change \\ Price change', ...sens[0].cells.map((c) => `${c.pricePct}%`)], ...sens.map((row) => [`${row.costPct}%`, ...row.cells.map((c) => Math.round(c.npv))])] }] : [])] : []}
      >
        {r && (<>
          <div className="h-72"><Bar data={{ labels: r.net.map((_, t) => String(t)), datasets: [
            { type: 'bar' as const, label: 'Net cash flow (Rs m)', data: r.net.map((v) => +(v / M).toFixed(2)), backgroundColor: r.net.map((v) => (v >= 0 ? '#2f7d4f' : '#b3261e')) },
            { type: 'line' as const, label: 'Cumulative (Rs m)', data: r.cumulative.map((v) => +(v / M).toFixed(2)), borderColor: '#96969c', backgroundColor: '#96969c', pointRadius: 0, tension: 0.2 } as never,
          ] }} options={{ scales: { x: { title: { display: true, text: 'Month' } }, y: { title: { display: true, text: 'Rs million' } } } }} /></div>
          {sens && (
            <Accordion title="Sensitivity: NPV (Rs million) for price and cost changes" defaultOpen>
              <div className="overflow-x-auto"><table className="w-full text-sm">
                <thead><tr className="text-right text-xs text-slate-500"><th className="py-1 text-left">Cost \ Price</th>{sens[0].cells.map((c) => <th key={c.pricePct}>{c.pricePct > 0 ? '+' : ''}{c.pricePct}%</th>)}</tr></thead>
                <tbody>{sens.map((row) => <tr key={row.costPct} className="border-t border-navy-950/[0.06] text-right tabular-nums"><td className="py-1 text-left font-medium">{row.costPct > 0 ? '+' : ''}{row.costPct}%</td>{row.cells.map((c) => <td key={c.pricePct} className={c.npv >= 0 ? 'text-[#2f7d4f]' : 'text-[#b3261e]'}>{fmt(c.npv / M, 1)}</td>)}</tr>)}</tbody>
              </table></div>
            </Accordion>
          )}
        </>)}
      </ResultCard>}
    />
  );
}
