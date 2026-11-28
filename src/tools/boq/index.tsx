import { makeRegister } from '../../components/makeRegister';
import { fmtRs } from '../../lib/format';

const n = (v: string) => Number(v) || 0;
const r = (section: string, item: string, unit: string) => ({ section, item, unit, qty: '', rate: '' });
export default makeRegister({
  id: 'boq',
  title: 'Bill of quantities',
  intro: 'Build a bill of quantities by section: item, unit, quantity and rate. Amounts and section totals are worked out. The starter list follows the parking-and-park BOQ structure in your project files; rates are empty for you to fill from the current schedule of rates.',
  columns: [
    { key: 'section', label: 'Section', type: 'select', options: ['Preliminary', 'Earthwork', 'Parking', 'Park', 'Services', 'Other'] },
    { key: 'item', label: 'Item', width: 260 },
    { key: 'unit', label: 'Unit', width: 80 },
    { key: 'qty', label: 'Quantity', type: 'number' },
    { key: 'rate', label: 'Rate (Rs)', type: 'number' },
  ],
  initial: [
    r('Preliminary', 'Site clearance and setting out', 'job'), r('Preliminary', 'Mobilisation and temporary works', 'job'),
    r('Earthwork', 'Excavation in ordinary soil', 'cu m'), r('Earthwork', 'Compacted fill in layers', 'cu m'),
    r('Parking', 'Sub-base (granular) 150 mm', 'sq m'), r('Parking', 'Base course 150 mm', 'sq m'), r('Parking', 'Asphalt wearing course 50 mm', 'sq m'), r('Parking', 'Kerb stones', 'rft'), r('Parking', 'Road marking (stalls, arrows)', 'rft'),
    r('Park', 'Walkway tiles on bed', 'sq m'), r('Park', 'Grass plot with soil preparation', 'sq m'), r('Park', 'Trees (native, 6-8 ft)', 'no.'), r('Park', 'Benches', 'no.'), r('Park', 'Pole lights', 'no.'),
  ],
  derived: [{ label: 'Amount (Rs)', value: (x) => fmtRs(n(x.qty) * n(x.rate)) }],
  summary: (rows) => {
    const secs = Object.entries(rows.reduce<Record<string, number>>((a, x) => { a[x.section] = (a[x.section] ?? 0) + n(x.qty) * n(x.rate); return a; }, {}));
    const total = secs.reduce((s, [, v]) => s + v, 0);
    return (
      <div className="rounded-2xl border border-navy-950/[0.08] bg-white p-5">
        <div className="flex items-baseline justify-between"><span className="text-sm font-medium text-navy-950">Abstract of cost</span><span className="num font-display text-2xl text-navy-950">{fmtRs(total)}</span></div>
        <div className="mt-3 grid gap-x-6 text-sm sm:grid-cols-2">
          {secs.map(([k, v]) => <div key={k} className="flex justify-between border-t border-navy-950/[0.06] py-1.5"><span className="text-slate-600">{k}</span><span className="num">{fmtRs(v)}</span></div>)}
        </div>
      </div>
    );
  },
  notes: ['Amount = quantity x rate. Rates must come from the current schedule of rates (MRS) for your district.'],
});
