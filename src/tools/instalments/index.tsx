import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { Accordion } from '../../components/Accordion';
import { usePersisted } from '../../lib/storage';
import { instalmentSchedule, amortization, emi } from '../../calc/finance';
import { fmtRs, num } from '../../lib/format';

export default function Instalments() {
  const [s, set, reset] = usePersisted('instalments', { mode: 'plot', price: '5000000', down: '20', months: '36', freq: 'monthly', balloon: '10', loan: '3000000', rate: '16', years: '10' });
  let error: string | null = null;
  let plan: ReturnType<typeof instalmentSchedule> | null = null;
  let am: ReturnType<typeof amortization> | null = null;
  let pay = 0;
  try {
    if (s.mode === 'plot') {
      error = validateNumber(s.price, { min: 1 }) || validateNumber(s.down, { min: 0, max: 100 }) || validateNumber(s.months, { min: 1, max: 360 }) || validateNumber(s.balloon, { min: 0, max: 100 });
      if (!error) plan = instalmentSchedule({ price: num(s.price), downPct: num(s.down), months: Math.round(num(s.months)), frequency: s.freq as 'monthly' | 'quarterly', balloonPct: num(s.balloon) });
    } else {
      error = validateNumber(s.loan, { min: 0 }) || validateNumber(s.rate, { min: 0, max: 100 }) || validateNumber(s.years, { min: 0.1, max: 40 });
      if (!error) { const n = Math.round(num(s.years) * 12); pay = emi(num(s.loan), num(s.rate), n); am = amortization(num(s.loan), num(s.rate), n); }
    }
  } catch (e) { error = (e as Error).message; }
  const each = plan?.find((p) => p.no === 1)?.amount ?? 0;
  const totalInterest = am ? am.reduce((a, r) => a + r.interest, 0) : 0;
  return (
    <ToolPage id="instalments" onReset={reset}
      intro="Plot payment plans (down payment, monthly or quarterly instalments, balloon on possession) and bank loan EMI tables. Export the full schedule to Excel."
      inputs={<>
        <SelectField label="Plan type" value={s.mode} onChange={(v) => set({ ...s, mode: v })} options={[{ value: 'plot', label: 'Plot / property instalment plan' }, { value: 'loan', label: 'Bank loan (EMI)' }]} />
        {s.mode === 'plot' ? (
          <FieldGroup title="Plot plan">
            <NumberField label="Price" unit="Rs" value={s.price} onChange={(v) => set({ ...s, price: v })} />
            <NumberField label="Down payment" unit="%" value={s.down} onChange={(v) => set({ ...s, down: v })} />
            <NumberField label="Plan length" unit="months" value={s.months} onChange={(v) => set({ ...s, months: v })} />
            <SelectField label="Instalments" value={s.freq} onChange={(v) => set({ ...s, freq: v })} options={[{ value: 'monthly', label: 'Monthly' }, { value: 'quarterly', label: 'Quarterly' }]} />
            <NumberField label="Balloon / possession" unit="%" value={s.balloon} onChange={(v) => set({ ...s, balloon: v })} />
          </FieldGroup>
        ) : (
          <FieldGroup title="Loan">
            <NumberField label="Loan amount" unit="Rs" value={s.loan} onChange={(v) => set({ ...s, loan: v })} />
            <NumberField label="Interest rate" unit="% per year" value={s.rate} onChange={(v) => set({ ...s, rate: v })} />
            <NumberField label="Term" unit="years" value={s.years} onChange={(v) => set({ ...s, years: v })} />
          </FieldGroup>
        )}
      </>}
      result={<ResultCard title={s.mode === 'plot' ? 'Instalment plan' : 'Loan EMI'} fileName="fpro-instalments" error={error}
        inputs={s.mode === 'plot' ? [{ label: 'Price', value: fmtRs(num(s.price)) }, { label: 'Down', value: `${s.down}%` }, { label: 'Length', value: `${s.months} months` }, { label: 'Frequency', value: s.freq }, { label: 'Balloon', value: `${s.balloon}%` }] : [{ label: 'Loan', value: fmtRs(num(s.loan)) }, { label: 'Rate', value: `${s.rate}%` }, { label: 'Term', value: `${s.years} years` }]}
        results={plan ? [
          { label: 'Down payment', value: fmtRs(plan[0].amount), primary: true },
          { label: `${s.freq === 'quarterly' ? 'Quarterly' : 'Monthly'} instalment`, value: fmtRs(each), primary: true },
          { label: 'Balloon / possession', value: fmtRs((num(s.price) * num(s.balloon)) / 100), primary: true },
          { label: 'Number of instalments', value: plan.filter((p) => p.no > 0 && p.label.includes('instalment')).length, digits: 0 },
          { label: 'Total paid', value: fmtRs(plan[plan.length - 1].cumulative) },
        ] : am ? [
          { label: 'Monthly EMI', value: fmtRs(pay), primary: true },
          { label: 'Total interest', value: fmtRs(totalInterest), primary: true },
          { label: 'Total repaid', value: fmtRs(pay * am.length), primary: true },
          { label: 'Months', value: am.length, digits: 0 },
        ] : []}
        method={s.mode === 'plot' ? 'Equal instalments (no interest)' : 'Equated monthly instalment (reducing balance)'}
        formula={s.mode === 'plot' ? ['down = price x down %', 'balloon = price x balloon %', 'instalment = (price - down - balloon) / number of instalments'] : ['EMI = P r (1+r)^n / ((1+r)^n - 1), r = annual rate / 12', 'interest_t = balance x r; principal_t = EMI - interest_t']}
        sources={[formulaSource(s.mode === 'plot' ? 'Equal-instalment schedule' : 'EMI annuity formula')]}
        assumptions={s.mode === 'plot' ? ['No interest or late fee in the plan; balloon is paid with the last instalment.'] : ['Fixed rate, monthly payments, no fees or insurance.']}
        extraSheets={plan ? [{ name: 'Schedule', rows: [['No', 'Month', 'Payment', 'Amount (Rs)', 'Cumulative (Rs)'], ...plan.map((p) => [p.no, p.month, p.label, Math.round(p.amount), Math.round(p.cumulative)])] }] : am ? [{ name: 'Amortization', rows: [['Month', 'Opening', 'EMI', 'Interest', 'Principal', 'Closing'], ...am.map((r) => [r.period, Math.round(r.opening), Math.round(r.payment), Math.round(r.interest), Math.round(r.principal), Math.round(r.closing)])] }] : []}
      >
        <Accordion title="Full schedule" defaultOpen>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-sm">
              {plan && (<><thead><tr className="sticky top-0 bg-white text-right text-xs text-slate-500"><th className="py-1 text-left">Payment</th><th>Month</th><th>Amount</th><th>Cumulative</th></tr></thead>
                <tbody>{plan.map((p) => <tr key={`${p.no}-${p.label}`} className="border-t border-navy-950/[0.06] text-right tabular-nums"><td className="py-1 text-left">{p.label}</td><td>{p.month}</td><td>{fmtRs(p.amount)}</td><td>{fmtRs(p.cumulative)}</td></tr>)}</tbody></>)}
              {am && (<><thead><tr className="sticky top-0 bg-white text-right text-xs text-slate-500"><th className="py-1 text-left">Month</th><th>Opening</th><th>Interest</th><th>Principal</th><th>Closing</th></tr></thead>
                <tbody>{am.map((r) => <tr key={r.period} className="border-t border-navy-950/[0.06] text-right tabular-nums"><td className="py-1 text-left">{r.period}</td><td>{fmtRs(r.opening)}</td><td>{fmtRs(r.interest)}</td><td>{fmtRs(r.principal)}</td><td>{fmtRs(r.closing)}</td></tr>)}</tbody></>)}
            </table>
          </div>
        </Accordion>
      </ResultCard>}
    />
  );
}
