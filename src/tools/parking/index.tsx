import { Plus, Trash2 } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { CellInput, NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { STANDARDS, RULES } from '../../data/library';
import { citeRule } from '../../data/types';
import { fmt, num } from '../../lib/format';

interface Norm { use: string; sqft_per_space?: number; rooms_per_space?: number; basis: string }
const NORMS = STANDARDS.find((s) => s.category === 'parking norms')!;
const MOTO = RULES.find((r) => r.clause === '2.6 (ii)');
const GEOM = RULES.find((r) => r.clause === '5.7.3');
const list = NORMS.value as Norm[];

export default function Parking() {
  const [s, set, reset] = usePersisted('parking', { rows: [['1', '24000'], ['9', '6000']] as string[][], provided: '30' });
  const rowsErr = s.rows.some((r) => validateNumber(r[1], { min: 0 }));
  const error = rowsErr ? 'Every row needs a floor area or number of rooms (zero or more).' : validateNumber(s.provided, { min: 0, allowEmpty: true });
  const calc = s.rows.map((r) => {
    const n = list[Number(r[0])] ?? list[0];
    const qty = num(r[1]);
    const spaces = n.sqft_per_space ? qty / n.sqft_per_space : n.rooms_per_space ? qty / n.rooms_per_space : 0;
    return { n, qty, spaces };
  });
  const total = calc.reduce((a, c) => a + c.spaces, 0);
  const required = Math.ceil(total - 1e-9);
  const g = (GEOM?.value as { car: { stall_width_ft: number; stall_length_ft: number } } | undefined)?.car;
  const carArea = g ? required * g.stall_width_ft * g.stall_length_ft : null;
  const provided = s.provided.trim() ? num(s.provided) : null;
  const setR = (i: number, j: number, v: string) => set({ ...s, rows: s.rows.map((r, ri) => (ri === i ? r.map((c, ci) => (ci === j ? v : c)) : r)) });
  return (
    <ToolPage id="parking" onReset={reset}
      intro="Required car parking for a building from its floor area by use, using the LDA Building and Zoning Regulations norms (clause 3.11), compared with the spaces you provide."
      inputs={<>
        <div>
          <div className="mb-1 grid grid-cols-[1fr_100px_24px] gap-2 text-xs text-slate-500"><span>Use (library norm)</span><span>Area sq ft / rooms</span><span /></div>
          <div className="space-y-2">{s.rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_100px_24px] items-center gap-2">
              <select aria-label="Use" value={r[0]} onChange={(e) => setR(i, 0, e.target.value)} className="min-w-0 rounded-md border border-navy-950/[0.14] px-2 py-1 text-sm">
                {list.map((n, k) => <option key={k} value={k}>{n.use} — {n.sqft_per_space ? `1 per ${fmt(n.sqft_per_space, 0)} sq ft` : `1 per ${n.rooms_per_space} rooms`}</option>)}
              </select>
              <CellInput ariaLabel="Quantity" value={r[1]} onChange={(v) => setR(i, 1, v)} />
              <button type="button" aria-label="Remove" onClick={() => set({ ...s, rows: s.rows.filter((_, ri) => ri !== i) })} className="text-slate-400 hover:text-[#b3261e]"><Trash2 size={14} /></button>
            </div>))}</div>
          <button type="button" onClick={() => set({ ...s, rows: [...s.rows, ['1', '']] })} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-navy-950"><Plus size={14} /> Add use</button>
        </div>
        <NumberField label="Car spaces provided" unit="spaces" allowEmpty value={s.provided} onChange={(v) => set({ ...s, provided: v })} />
      </>}
      result={<ResultCard title="Parking requirement" fileName="fpro-parking" error={error}
        inputs={calc.map((c) => ({ label: c.n.use, value: `${fmt(c.qty, 0)} ${c.n.rooms_per_space ? 'rooms' : 'sq ft'}` }))}
        results={[
          { label: 'Car spaces required', value: required, unit: 'spaces', primary: true, digits: 0 },
          ...(provided !== null ? [{ label: provided >= required ? 'Surplus' : 'Shortfall', value: Math.abs(provided - required), unit: 'spaces', primary: true, digits: 0, tone: provided >= required ? 'good' : 'bad' } as const] : []),
          { label: 'Motorcycle parking area (16%)', value: carArea !== null ? carArea * 0.16 : null, dim: 'area', primary: true },
          { label: 'Exact requirement', value: total, unit: 'spaces', digits: 2 },
          { label: 'Car stall area (8 x 16 ft each)', value: carArea, dim: 'area' },
          ...(provided !== null && required > 0 ? [{ label: 'Provided vs required', value: (provided / required) * 100, unit: '%', digits: 0 }] : []),
        ]}
        method="Parking norm method (area or rooms / norm)"
        formula={['spaces = floor area / sq ft per space (or rooms / rooms per space)', 'total required = round up (Σ spaces)', 'motorcycle area = 16% of car parking area', 'stall area = spaces x 8 ft x 16 ft (aisles extra)']}
        sources={[citeRule(NORMS), ...(MOTO ? [citeRule(MOTO)] : []), ...(GEOM ? [citeRule(GEOM)] : []), formulaSource('Sum and round up')]}
        assumptions={['Floor area excludes plant rooms, AC plant, substation and prayer space (BZR 5.7.1).', 'Mixed-use buildings: each use calculated separately (BZR 3.11 c).', 'Parking is not required in some approved-scheme commercial areas where the layout plan already provides it (BZR 3.11 c).', 'Stall area excludes aisles (16-18 ft, BZR 5.7.3) and ramps; lay out the parking to get the gross area.']}
      />}
    />
  );
}
