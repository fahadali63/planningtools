import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { affordability } from '../../calc/planning';
import { fmtRs, num } from '../../lib/format';

export default function Affordability() {
  const share = useDefault('housing_share');
  const [s, set, reset] = usePersisted('affordability', { income: '150000', share: String(share), deposit: '1500000', rate: '18', years: '20', market: '12000000' });
  const error = validateNumber(s.income, { min: 0 }) || validateNumber(s.share, { min: 0, max: 100 }) || validateNumber(s.deposit, { min: 0, allowEmpty: true }) || validateNumber(s.rate, { min: 0, max: 100 }) || validateNumber(s.years, { min: 1, max: 40 }) || validateNumber(s.market, { min: 0 });
  const r = error ? null : affordability(num(s.income), num(s.share), num(s.deposit || '0'), num(s.rate), num(s.years), num(s.market));
  return (
    <ToolPage id="affordability" onReset={reset}
      intro="What house price a household can afford from its income, savings and a loan, and the gap to a market price you enter."
      inputs={<>
        <FieldGroup title="Household">
          <NumberField label="Monthly household income" unit="Rs" value={s.income} onChange={(v) => set({ ...s, income: v })} />
          <NumberField label="Share of income for housing" unit="%" value={s.share} onChange={(v) => set({ ...s, share: v })} source={typicalSource('default from Settings')} />
          <NumberField label="Savings for down payment" unit="Rs" allowEmpty value={s.deposit} onChange={(v) => set({ ...s, deposit: v })} />
        </FieldGroup>
        <FieldGroup title="Loan and market">
          <NumberField label="Loan interest rate" unit="% per year" value={s.rate} onChange={(v) => set({ ...s, rate: v })} />
          <NumberField label="Loan term" unit="years" value={s.years} onChange={(v) => set({ ...s, years: v })} />
          <NumberField label="Market price of target home" unit="Rs" value={s.market} onChange={(v) => set({ ...s, market: v })} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Affordability" fileName="fpro-affordability" error={error}
        inputs={[{ label: 'Income', value: fmtRs(num(s.income)) + '/month' }, { label: 'Housing share', value: `${s.share}%` }, { label: 'Savings', value: fmtRs(num(s.deposit || '0')) }, { label: 'Rate', value: `${s.rate}%` }, { label: 'Term', value: `${s.years} years` }, { label: 'Market price', value: fmtRs(num(s.market)) }]}
        results={r ? [
          { label: 'Affordable price', value: fmtRs(r.price), primary: true },
          { label: r.gap > 0 ? 'Gap to market price' : 'Surplus over market price', value: fmtRs(Math.abs(r.gap)), primary: true, tone: r.gap > 0 ? 'bad' : 'good' },
          { label: 'Price to annual income', value: r.priceToIncome, unit: 'x', primary: true, digits: 1 },
          { label: 'Affordable monthly payment', value: fmtRs(r.payment) },
          { label: 'Loan amount supported', value: fmtRs(r.loan) },
        ] : []}
        method="Present value of an annuity (affordable loan) + savings"
        formula={['payment = income x share', 'loan = payment x (1 - (1 + r)^-n) / r, r = annual rate / 12, n = years x 12', 'affordable price = loan + savings', 'gap = market price - affordable price']}
        sources={[formulaSource('Annuity present value (loan affordability)'), typicalSource('Share of income for housing (Settings)')]}
        assumptions={['Fixed interest rate and equal monthly payments.', 'Bank loan-to-value limits, fees and insurance are not included.', 'Income stays constant over the term.']}
      />}
    />
  );
}
