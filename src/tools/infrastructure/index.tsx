import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { STANDARDS } from '../../data/library';
import { citeRule } from '../../data/types';
import { num } from '../../lib/format';

const WATER = STANDARDS.find((s) => s.topic === 'domestic water demand')!;
const PEAK = STANDARDS.find((s) => s.topic === 'water peak factors')!;
const WASTE = STANDARDS.find((s) => s.topic === 'solid waste standards')!;
const GAL = 3.785411784; // litres per US gallon (NRM gpcd is US gallons)
const levels = WATER.value as { service: string; gpcd_min: number; gpcd_max: number }[];
const pk = PEAK.value as { max_day_factor: number; peak_hour_factor: number };
const sw = WASTE.value as { generation_kg_pcd: number[]; density_kg_m3: number[]; landfill_acre_per_year_per_10000: number[] };

export default function Infrastructure() {
  const hhSize = useDefault('hh_size');
  const sewage = useDefault('sewage_ratio');
  const elec = useDefault('elec_kw_hh');
  const gas = useDefault('gas_m3_hh');
  const [s, set, reset] = usePersisted('infrastructure', {
    pop: '50000', level: '0', gpcd: String(levels[0].gpcd_min), maxDay: String(pk.max_day_factor), peakHour: String(pk.peak_hour_factor),
    sewage: String(sewage), waste: String(sw.generation_kg_pcd[1]), density: String(sw.density_kg_m3[1]), hh: String(hhSize), elec: String(elec), gas: String(gas),
  });
  const keys = ['pop', 'gpcd', 'maxDay', 'peakHour', 'sewage', 'waste', 'density', 'hh', 'elec', 'gas'] as const;
  const error = keys.map((k) => validateNumber(s[k], { min: k === 'pop' ? 0 : 0.0001 })).find(Boolean) ?? null;
  const P = num(s.pop);
  const lpcd = num(s.gpcd) * GAL;
  const avgM3 = (P * lpcd) / 1000;
  const lvl = levels[Number(s.level)] ?? levels[0];
  const households = P / num(s.hh);
  const wasteT = (P * num(s.waste)) / 1000;
  return (
    <ToolPage id="infrastructure" onReset={reset}
      intro="Daily water, sewage, solid waste, electricity and gas demand from population. Water and waste rates come from the National Reference Manual; energy factors are editable typical values."
      inputs={<>
        <NumberField label="Population" unit="people" value={s.pop} onChange={(v) => set({ ...s, pop: v })} />
        <FieldGroup title="Water (library)" cols={1}>
          <SelectField label="Service level (NRM Table 8.3)" value={s.level} onChange={(v) => set({ ...s, level: v, gpcd: String(levels[Number(v)].gpcd_min) })} options={levels.map((l, i) => ({ value: String(i), label: `${l.service}: ${l.gpcd_min}-${l.gpcd_max} gpcd` }))} />
          <div className="grid grid-cols-3 gap-2">
            <NumberField label="Demand" unit="US gal/p/d" value={s.gpcd} onChange={(v) => set({ ...s, gpcd: v })} help={`Library range ${lvl.gpcd_min}-${lvl.gpcd_max}`} />
            <NumberField label="Max day factor" unit="x" value={s.maxDay} onChange={(v) => set({ ...s, maxDay: v })} />
            <NumberField label="Peak hour factor" unit="x" value={s.peakHour} onChange={(v) => set({ ...s, peakHour: v })} />
          </div>
        </FieldGroup>
        <FieldGroup title="Sewage and waste">
          <NumberField label="Sewage share of water" unit="fraction" value={s.sewage} onChange={(v) => set({ ...s, sewage: v })} source={typicalSource('Settings')} />
          <NumberField label="Solid waste" unit="kg/person/day" value={s.waste} onChange={(v) => set({ ...s, waste: v })} help="Library: 0.5 - 0.75 - 1" />
          <NumberField label="Waste density" unit="kg/m³" value={s.density} onChange={(v) => set({ ...s, density: v })} help="Library: 200 - 250 - 300" />
        </FieldGroup>
        <FieldGroup title="Energy (typical, verify)">
          <NumberField label="Household size" unit="persons" value={s.hh} onChange={(v) => set({ ...s, hh: v })} />
          <NumberField label="Electric demand" unit="kW/household" value={s.elec} onChange={(v) => set({ ...s, elec: v })} />
          <NumberField label="Gas use" unit="m³/household/day" value={s.gas} onChange={(v) => set({ ...s, gas: v })} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Infrastructure demand" fileName="fpro-infrastructure" error={error}
        inputs={keys.map((k) => ({ label: k, value: s[k] }))}
        results={error ? [] : [
          { label: 'Average water demand', value: avgM3, unit: 'm³/day', primary: true, digits: 0 },
          { label: 'Sewage flow', value: avgM3 * num(s.sewage), unit: 'm³/day', primary: true, digits: 0 },
          { label: 'Solid waste', value: wasteT, unit: 'tonnes/day', primary: true, digits: 1 },
          { label: 'Water per person', value: lpcd, unit: 'L/day', digits: 0 },
          { label: 'Maximum day demand', value: avgM3 * num(s.maxDay), unit: 'm³/day', digits: 0 },
          { label: 'Peak hour flow', value: (avgM3 * num(s.maxDay) * num(s.peakHour) * 1000) / 86400, unit: 'L/s', digits: 1 },
          { label: 'Average water demand', value: (avgM3 / GAL) * 1000 / 1e6, unit: 'million US gal/day', digits: 3 },
          { label: 'Waste volume', value: (wasteT * 1000) / num(s.density), unit: 'm³/day', digits: 1 },
          { label: 'Landfill area (library mid value)', value: (P / 10000) * sw.landfill_acre_per_year_per_10000[1], unit: 'acres/year', digits: 2 },
          { label: 'Households', value: households, unit: 'households', digits: 0 },
          { label: 'Electric load', value: (households * num(s.elec)) / 1000, unit: 'MW', digits: 2 },
          { label: 'Gas demand', value: households * num(s.gas), unit: 'm³/day', digits: 0 },
        ]}
        method="Per-capita demand method"
        formula={['water (m³/d) = population x gpcd x 3.7854 L/gal / 1000', 'max day = average x max day factor; peak hour = max day x peak hour factor', 'sewage = water x sewage share', 'waste (t/d) = population x kg/p/d / 1000; volume = mass / density', 'electric (MW) = households x kW/household / 1000']}
        sources={[citeRule(WATER), citeRule(PEAK), citeRule(WASTE), formulaSource('Per-capita demand'), typicalSource('Sewage share, electric and gas factors (Settings)')]}
        assumptions={['Domestic demand only; add commercial, institutional and industrial demand separately.', 'gpcd means US gallons per capita per day as defined in the National Reference Manual.', 'Electric demand per household is after diversity.']}
      />}
    />
  );
}
