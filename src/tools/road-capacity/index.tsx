import { Doughnut } from 'react-chartjs-2';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { CellInput, NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault, useDefaultArray } from '../../store/settings';
import { totalPcu, losFromThresholds } from '../../calc/traffic';
import { STANDARDS } from '../../data/library';
import { citeRule } from '../../data/types';
import { fmt, num } from '../../lib/format';
import { PALETTE } from '../../lib/charts';

const PCU = STANDARDS.find((s) => s.topic === 'passenger car units')!;
const CAP = STANDARDS.find((s) => s.topic === 'lane capacity')!;
const pcuTab = PCU.value as Record<string, Record<string, number>>;
const capV = CAP.value as { practical_dry_vph: number };
const CLASSES = [
  { key: 'car', name: 'Car / jeep / van' }, { key: 'motorcycle', name: 'Motorcycle' }, { key: 'rickshaw', name: 'Auto / chingchi rickshaw' }, { key: 'bus', name: 'Bus / wagon' },
  { key: 'truck', name: 'Truck' }, { key: 'bicycle', name: 'Bicycle' }, { key: 'animal_drawn', name: 'Animal-drawn cart' },
];

export default function RoadCapacity() {
  const rick = useDefault('pcu_rickshaw');
  const vc = useDefaultArray('los_vc');
  const [s, set, reset] = usePersisted('road-capacity', {
    context: 'urban_roads', lanes: '4', width: '14', cap: String(capV.practical_dry_vph), los: vc.join(', '),
    counts: { car: '1400', motorcycle: '2200', rickshaw: '500', bus: '80', truck: '60', bicycle: '120', animal_drawn: '10' } as Record<string, string>,
    pcu: {} as Record<string, string>,
  });
  const lib = pcuTab[s.context] ?? pcuTab.urban_roads;
  const pcuFor = (k: string) => (s.pcu[k] !== undefined && s.pcu[k] !== '' ? num(s.pcu[k]) : k === 'rickshaw' ? rick : lib[k]);
  const bands = s.los.split(',').map((x) => num(x));
  let error = CLASSES.some((c) => validateNumber(s.counts[c.key] || '0', { min: 0 }) || !(pcuFor(c.key) >= 0)) ? 'Counts and PCU factors must be zero or more.' : validateNumber(s.lanes, { min: 1 }) || validateNumber(s.cap, { min: 1 }) || validateNumber(s.width, { min: 0, allowEmpty: true });
  if (!error && (bands.length !== 5 || bands.some((b) => !Number.isFinite(b)))) error = 'LOS limits need 5 numbers (A to E).';
  const rows = CLASSES.map((c) => ({ ...c, count: num(s.counts[c.key] || '0'), pcu: pcuFor(c.key) }));
  const pcuTotal = error ? 0 : totalPcu(rows.map((r) => ({ name: r.name, count: r.count, pcu: r.pcu })));
  const vehTotal = rows.reduce((a, r) => a + r.count, 0);
  const capacity = num(s.lanes) * num(s.cap);
  const ratio = capacity > 0 ? pcuTotal / capacity : 0;
  const los = losFromThresholds(ratio, ['A', 'B', 'C', 'D', 'E'].map((l, i) => ({ los: l, max: bands[i] })));

  return (
    <ToolPage id="road-capacity" onReset={reset} wide
      intro="Convert a mixed traffic count to passenger car units (PCU) using the National Reference Manual factors, compare with road capacity and get the volume/capacity ratio and level of service."
      inputs={<div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <SelectField label="PCU set (NRM Table 7.13)" value={s.context} onChange={(v) => set({ ...s, context: v })} options={[{ value: 'urban_roads', label: 'Urban roads' }, { value: 'at_signals', label: 'At traffic signals' }, { value: 'at_roundabouts', label: 'At roundabouts' }, { value: 'existing_highway', label: 'Existing highway' }]} />
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Vehicle class</th><th>Count / hour</th><th>PCU</th></tr></thead>
            <tbody>{CLASSES.map((c) => (
              <tr key={c.key}><td className="py-1 pr-2">{c.name}</td>
                <td className="pr-2"><CellInput ariaLabel={`${c.name} count`} value={s.counts[c.key] ?? ''} onChange={(v) => set({ ...s, counts: { ...s.counts, [c.key]: v } })} /></td>
                <td><CellInput ariaLabel={`${c.name} PCU`} value={s.pcu[c.key] ?? ''} onChange={(v) => set({ ...s, pcu: { ...s.pcu, [c.key]: v } })} className="placeholder:text-slate-400" />
                  <span className={`block text-[10px] ${c.key === 'rickshaw' ? 'text-gold-700' : 'text-[#2f7d4f]'}`}>{c.key === 'rickshaw' ? `typical ${rick} (not in NRM)` : `library ${lib[c.key]}`}</span></td></tr>))}
            </tbody>
          </table>
        </div>
        <div className="space-y-3">
          <FieldGroup title="Road">
            <NumberField label="Number of lanes (both directions)" unit="lanes" value={s.lanes} onChange={(v) => set({ ...s, lanes: v })} />
            <NumberField label="Carriageway width" unit="m" allowEmpty value={s.width} onChange={(v) => set({ ...s, width: v })} help="For reference; NRM Table 7.7 lists 7-8 m per direction for primary roads." />
            <NumberField label="Capacity per lane" unit="PCU/h" value={s.cap} onChange={(v) => set({ ...s, cap: v })} source={citeRule(CAP)} help="NRM: practical lane capacity 1,000 veh/h (dry), 500 (slippery); theoretical 1,100-1,600." />
          </FieldGroup>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-700">LOS v/c limits A, B, C, D, E</label>
            <input value={s.los} onChange={(e) => set({ ...s, los: e.target.value })} className="rounded-lg border border-navy-950/[0.14] px-3 py-2 text-sm" />
            <span className="text-xs text-gold-700">Typical value, verify: not in library.</span>
          </div>
        </div>
      </div>}
      result={<ResultCard title="Capacity and level of service" fileName="fpro-road-capacity" error={error}
        inputs={[...rows.map((r) => ({ label: r.name, value: `${r.count} veh/h x ${r.pcu} PCU` })), { label: 'Lanes', value: s.lanes }, { label: 'Capacity per lane', value: `${s.cap} PCU/h` }]}
        results={error ? [] : [
          { label: 'Traffic volume', value: pcuTotal, unit: 'PCU/h', primary: true, digits: 0 },
          { label: 'v/c ratio', value: ratio, primary: true, digits: 2, tone: ratio <= bands[2] ? 'good' : ratio > bands[3] ? 'bad' : 'neutral' },
          { label: 'Level of service', value: los, primary: true, tone: ['A', 'B', 'C'].includes(los) ? 'good' : ['E', 'F'].includes(los) ? 'bad' : 'neutral' },
          { label: 'Road capacity', value: capacity, unit: 'PCU/h', digits: 0 },
          { label: 'Vehicles counted', value: vehTotal, unit: 'veh/h', digits: 0 },
          { label: 'Spare capacity', value: capacity - pcuTotal, unit: 'PCU/h', digits: 0, tone: capacity - pcuTotal < 0 ? 'bad' : 'neutral' },
        ]}
        method="PCU conversion and volume/capacity ratio"
        formula={['PCU/h = Σ (vehicles of class x PCU factor)', 'capacity = lanes x capacity per lane', 'v/c = PCU/h / capacity; LOS from v/c limits']}
        sources={[citeRule(PCU), citeRule(CAP), typicalSource('Rickshaw PCU and LOS v/c limits (Settings)')]}
        assumptions={['NRM lane capacity is in vehicles/h; it is used here as PCU/h per lane, as is common for mixed traffic. Adjust if you have a local value.', 'Side friction, parking, bus stops and junction effects reduce real capacity (NRM 7.4.1).']}
      >
        {!error && <div className="mx-auto h-56 max-w-sm"><Doughnut data={{ labels: rows.map((r) => r.name), datasets: [{ data: rows.map((r) => +(r.count * r.pcu).toFixed(1)), backgroundColor: PALETTE }] }} options={{ plugins: { legend: { position: 'right' }, title: { display: true, text: `PCU share (total ${fmt(pcuTotal, 0)})` } } }} /></div>}
      </ResultCard>}
    />
  );
}
