import { ToolPage } from '../../components/ToolPage';
import { CellInput, NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useSettings, DEFAULT_GROUPS } from '../../store/settings';
import { materialQuantities } from '../../calc/construction';
import { fmt, num } from '../../lib/format';

const MAT = DEFAULT_GROUPS.find((g) => g.id === 'construction')!.items.filter((i) => i.id !== 'mat_wastage');

export default function Materials() {
  const overrides = useSettings((s) => s.overrides);
  const factory = Object.fromEntries(MAT.map((m) => [m.id, String(overrides[m.id] ?? m.value)]));
  const wast = String(overrides.mat_wastage ?? DEFAULT_GROUPS.find((g) => g.id === 'construction')!.items.find((i) => i.id === 'mat_wastage')!.value);
  const [s, set, reset] = usePersisted('materials', { area: '2250', unit: 'sqft', ratios: factory as Record<string, string>, wastage: wast });
  const ratioErr = MAT.some((m) => validateNumber(s.ratios[m.id] ?? '', { min: 0 }));
  const error = ratioErr ? 'Every ratio must be zero or more.' : validateNumber(s.area, { min: 0 }) || validateNumber(s.wastage, { min: 0, max: 50 });
  const sqft = num(s.area) * (s.unit === 'sqm' ? 1 / 0.09290304 : 1);
  const q = error ? [] : materialQuantities(sqft, Object.fromEntries(MAT.map((m) => [m.label, { perSqft: num(s.ratios[m.id]), unit: m.unit.replace('/sq ft', '') }])), num(s.wastage));
  return (
    <ToolPage id="materials" onReset={reset}
      intro="Rough quantities of bricks, cement, sand, crush, steel and concrete for a covered area. All ratios are editable typical values for an RCC-frame building; replace them with your engineer's figures."
      inputs={<>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Covered area (all floors)" value={s.area} onChange={(v) => set({ ...s, area: v })} />
          <SelectField label="Unit" value={s.unit} onChange={(v) => set({ ...s, unit: v })} options={[{ value: 'sqft', label: 'sq ft' }, { value: 'sqm', label: 'sq m' }]} />
        </div>
        <div>
          <p className="mb-1 text-xs text-slate-500">Ratios per sq ft (typical value, verify)</p>
          <div className="space-y-1.5">{MAT.map((m) => (
            <div key={m.id} className="grid grid-cols-[1fr_90px_90px] items-center gap-2 text-sm"><span>{m.label}</span><CellInput ariaLabel={m.label} value={s.ratios[m.id] ?? ''} onChange={(v) => set({ ...s, ratios: { ...s.ratios, [m.id]: v } })} /><span className="text-xs text-slate-500">{m.unit}</span></div>))}</div>
        </div>
        <NumberField label="Wastage allowance" unit="%" value={s.wastage} onChange={(v) => set({ ...s, wastage: v })} source={typicalSource('Settings')} />
      </>}
      result={<ResultCard title="Material quantities" fileName="fpro-materials" error={error}
        inputs={[{ label: 'Covered area', value: `${fmt(sqft, 0)} sq ft` }, { label: 'Wastage', value: `${s.wastage}%` }, ...MAT.map((m) => ({ label: m.label, value: `${s.ratios[m.id]} ${m.unit}` }))]}
        results={q.map((x, i) => ({ label: x.name, value: x.qty, unit: x.unit, primary: i < 6, digits: x.qty > 100 ? 0 : 2 }))}
        method="Thumb-rule quantities per unit covered area"
        formula={['quantity = covered area x ratio per sq ft x (1 + wastage %)']}
        sources={[formulaSource('Area-ratio estimating'), typicalSource('All material ratios and wastage (Settings / this page)')]}
        assumptions={['Planning-level only; ratios vary with structure, storeys, wall thickness and specification.', 'Covered area includes all floors.', 'Use a detailed BOQ for tendering.']}
      />}
    />
  );
}
