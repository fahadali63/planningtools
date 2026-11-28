import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { SourceBadge, formulaSource, typicalSource, missingSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { rainwaterLitres } from '../../calc/hydraulics';
import { RULES } from '../../data/library';
import { citeRule } from '../../data/types';
import { num } from '../../lib/format';

const RECHARGE = RULES.find((r) => r.topic === 'rainwater recharge');

export default function Rainwater() {
  const C = useDefault('c_roof_rwh');
  const [s, set, reset] = usePersisted('rainwater', { roof: '150', unit: 'sqm', rain: '', C: String(C), demand: '200', dry: '30' });
  const error = String(s.rain).trim() === '' ? null : validateNumber(s.roof, { min: 0 }) || validateNumber(s.rain, { min: 0 }) || validateNumber(s.C, { min: 0, max: 1 }) || validateNumber(s.demand, { min: 0 }) || validateNumber(s.dry, { min: 0 });
  const roofM2 = num(s.roof) * (s.unit === 'sqft' ? 0.09290304 : 1);
  const L = error || String(s.rain).trim() === '' ? null : rainwaterLitres(roofM2, num(s.rain), num(s.C));
  const tank = L === null ? null : Math.min(L, num(s.demand) * num(s.dry));
  return (
    <ToolPage id="rainwater" onReset={reset}
      intro="Rainwater a roof can collect in a year and a tank size to cover a dry spell. Type the annual rainfall for your location."
      inputs={<>
        <FieldGroup title="Roof">
          <NumberField label="Roof area" value={s.roof} onChange={(v) => set({ ...s, roof: v })} />
          <SelectField label="Unit" value={s.unit} onChange={(v) => set({ ...s, unit: v })} options={[{ value: 'sqm', label: 'sq m' }, { value: 'sqft', label: 'sq ft' }]} />
          <NumberField label="Runoff coefficient" unit="C" value={s.C} onChange={(v) => set({ ...s, C: v })} source={typicalSource('Settings')} />
        </FieldGroup>
        <NumberField label="Annual rainfall" unit="mm/year" notInLibrary value={s.rain} onChange={(v) => set({ ...s, rain: v })} />
        <FieldGroup title="Use">
          <NumberField label="Daily use from tank" unit="L/day" value={s.demand} onChange={(v) => set({ ...s, demand: v })} />
          <NumberField label="Dry days to cover" unit="days" value={s.dry} onChange={(v) => set({ ...s, dry: v })} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Rainwater harvest" fileName="fpro-rainwater" error={error}
        empty={String(s.rain).trim() === '' ? 'Annual rainfall is not in the library. Enter it for your city (mm/year).' : null}
        inputs={[{ label: 'Roof area', value: `${s.roof} ${s.unit}` }, { label: 'Annual rainfall', value: `${s.rain} mm` }, { label: 'C', value: s.C }, { label: 'Daily use', value: `${s.demand} L` }, { label: 'Dry days', value: s.dry }]}
        results={L === null ? [] : [
          { label: 'Water harvested per year', value: L, unit: 'litres', primary: true, digits: 0 },
          { label: 'Suggested tank size', value: tank! / 1000, unit: 'm³', primary: true, digits: 2 },
          { label: 'Days of use per year', value: num(s.demand) > 0 ? L / num(s.demand) : null, unit: 'days', primary: true, digits: 0 },
          { label: 'Water harvested', value: L / 1000, unit: 'm³/year', digits: 1 },
          { label: 'Suggested tank size', value: tank!, unit: 'litres', digits: 0 },
          { label: 'Suggested tank size', value: tank! / 3.785411784, unit: 'US gallons', digits: 0 },
        ]}
        method="Roof yield = area x rainfall x runoff coefficient"
        formula={['litres/year = roof area (m²) x rainfall (mm) x C   (1 mm on 1 m² = 1 L)', 'tank = min(annual yield, daily use x dry days)']}
        sources={[formulaSource('Rainwater harvesting yield'), typicalSource('Roof runoff coefficient (Settings)'), missingSource('annual rainfall (user entered)')]}
        assumptions={['First-flush losses are included only through C.', 'Tank sized for a dry spell, capped by the year’s total yield; a monthly water balance gives a better size.']}
      >
        {RECHARGE && <div className="rounded-lg bg-[#2f7d4f]/[0.06] p-3 text-xs text-[#2f7d4f]"><p className="mb-1">Related library rule: {RECHARGE.plain_english}</p><SourceBadge source={citeRule(RECHARGE)} /></div>}
      </ResultCard>}
    />
  );
}
