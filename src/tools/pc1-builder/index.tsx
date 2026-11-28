import { makeRegister } from '../../components/makeRegister';
import { fmtRs } from '../../lib/format';
import { useDefault } from '../../store/settings';

const n = (v: string) => Number(v) || 0;
const r = (component: string, unit: string) => ({ component, unit, qty: '', rate: '', y1: '50', y2: '50' });

function Summary({ rows }: { rows: Record<string, string>[] }) {
  const phys = useDefault('physical_contingency'), price = useDefault('price_contingency');
  const base = rows.reduce((a, x) => a + n(x.qty) * n(x.rate), 0);
  const total = base * (1 + phys / 100) * (1 + price / 100);
  const y1 = rows.reduce((a, x) => a + n(x.qty) * n(x.rate) * (n(x.y1) / 100), 0), y2 = rows.reduce((a, x) => a + n(x.qty) * n(x.rate) * (n(x.y2) / 100), 0);
  const line = (k: string, v: string) => <div className="flex justify-between border-t border-navy-950/[0.06] py-1.5 text-sm"><span className="text-slate-600">{k}</span><span className="num">{v}</span></div>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-navy-950/[0.08] bg-white p-5">
        <div className="flex items-baseline justify-between"><span className="text-sm font-medium text-navy-950">Total project cost</span><span className="num font-display text-2xl">{fmtRs(total)}</span></div>
        <div className="mt-3">{line('Base cost', fmtRs(base))}{line(`Physical contingency ${phys}%`, fmtRs(base * phys / 100))}{line(`Price contingency ${price}%`, fmtRs(base * (1 + phys / 100) * price / 100))}{line('Year 1 phasing (base)', fmtRs(y1))}{line('Year 2 phasing (base)', fmtRs(y2))}</div>
        <p className="mt-2 text-xs text-slate-500">Contingency rates: typical value, verify (Settings). Use the rates notified by the Planning & Development Board.</p>
      </div>
      <div className="rounded-2xl border border-navy-950/[0.08] bg-white p-5 text-sm leading-6 text-slate-600">
        <div className="mb-2 text-sm font-medium text-navy-950">PC-I proforma sections to complete</div>
        <ol className="list-decimal space-y-0.5 pl-5">
          {['Name, location and authorities responsible', 'Plan provision and relation to the sector policy', 'Project objectives and description', 'Capital cost estimate (this table)', 'Annual operating cost after completion', 'Demand and supply analysis', 'Financial plan and sources of funding', 'Project benefits and analysis (financial, economic, social, environmental)', 'Implementation schedule', 'Management structure and manpower', 'Additional projects or decisions needed', 'Certificates and signatures'].map((x) => <li key={x}>{x}</li>)}
        </ol>
        <p className="mt-2 text-xs text-slate-500">Check the current PC-I form and instructions of the Planning Commission / P&D Board before submission.</p>
      </div>
    </div>
  );
}

export default makeRegister({
  id: 'pc1-builder',
  title: 'PC-I capital cost',
  intro: 'Prepare the capital cost part of a PC-I (Planning Commission proforma for development projects): components with quantities and rates, physical and price contingencies, and phasing across financial years, with a checklist of the other proforma sections.',
  columns: [
    { key: 'component', label: 'Component', width: 240 },
    { key: 'unit', label: 'Unit', width: 80 },
    { key: 'qty', label: 'Quantity', type: 'number' },
    { key: 'rate', label: 'Rate (Rs)', type: 'number' },
    { key: 'y1', label: 'Year 1 %', type: 'number', width: 80 },
    { key: 'y2', label: 'Year 2 %', type: 'number', width: 80 },
  ],
  initial: [r('Land acquisition', 'kanal'), r('Survey, design and supervision', 'job'), r('Roads and streets', 'sq m'), r('Water supply', 'km'), r('Sewerage and drainage', 'km'), r('Street lights', 'no.'), r('Parks and plantation', 'acre')],
  derived: [{ label: 'Amount (Rs)', value: (x) => fmtRs(n(x.qty) * n(x.rate)) }, { label: 'Phasing', value: (x) => `${n(x.y1) + n(x.y2)}%`, tone: (x) => (n(x.y1) + n(x.y2) !== 100 ? 'bad' : undefined) }],
  summary: (rows) => <Summary rows={rows} />,
  notes: ['Amount = quantity x rate. Phasing per component should add to 100%.'],
});
