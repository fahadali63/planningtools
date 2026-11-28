import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { housingDemand } from '../../calc/planning';
import { num } from '../../lib/format';

export default function HousingDemand() {
  const hh = useDefault('hh_size');
  const vac = useDefault('vacancy');
  const dens = useDefault('density_du_acre');
  const [s, set, reset] = usePersisted('housing-demand', { pop: '250000', hh: String(hh), vac: String(vac), existing: '30000', density: String(dens) });
  const error = validateNumber(s.pop, { min: 0 }) || validateNumber(s.hh, { min: 0.1 }) || validateNumber(s.vac, { min: 0, max: 99 }) || validateNumber(s.existing, { min: 0, allowEmpty: true }) || validateNumber(s.density, { min: 0.01 });
  const r = error ? null : housingDemand(num(s.pop), num(s.hh), num(s.vac), num(s.existing || '0'), num(s.density));
  return (
    <ToolPage id="housing-demand" onReset={reset}
      intro="From population, household size and vacancy, work out households, housing units needed and the land required at a chosen density."
      inputs={<>
        <FieldGroup title="People">
          <NumberField label="Population" unit="people" value={s.pop} onChange={(v) => set({ ...s, pop: v })} />
          <NumberField label="Household size" unit="persons" value={s.hh} onChange={(v) => set({ ...s, hh: v })} source={typicalSource('default from Settings')} />
        </FieldGroup>
        <FieldGroup title="Stock and land">
          <NumberField label="Vacancy rate" unit="%" value={s.vac} onChange={(v) => set({ ...s, vac: v })} source={typicalSource('default from Settings')} />
          <NumberField label="Existing housing units" unit="units" allowEmpty value={s.existing} onChange={(v) => set({ ...s, existing: v })} />
          <NumberField label="Net density" unit="DU/acre" value={s.density} onChange={(v) => set({ ...s, density: v })} source={typicalSource('choose for your scheme')} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Housing demand" fileName="fpro-housing-demand" error={error}
        inputs={[{ label: 'Population', value: s.pop }, { label: 'Household size', value: s.hh }, { label: 'Vacancy', value: `${s.vac}%` }, { label: 'Existing units', value: s.existing || 0 }, { label: 'Density', value: `${s.density} DU/acre` }]}
        results={r ? [
          { label: 'New housing units needed', value: r.newUnits, unit: 'units', primary: true, digits: 0 },
          { label: 'Land needed', value: r.landAcres, unit: 'acres', primary: true, digits: 1 },
          { label: 'Households', value: r.households, unit: 'households', primary: true, digits: 0 },
          { label: 'Total stock needed', value: r.stockNeeded, unit: 'units', digits: 0 },
          { label: 'Land needed', value: r.landHa, unit: 'hectares', digits: 2 },
          { label: 'Land needed', value: r.landAcres * 9.68, unit: 'kanal', digits: 0 },
        ] : []}
        method="Household-based housing need"
        formula={['households = population / household size', 'stock needed = households / (1 - vacancy rate)', 'new units = stock needed - existing units', 'land = new units / net density']}
        sources={[formulaSource('Household method of housing need'), typicalSource('Household size, vacancy and density defaults (Settings)')]}
        assumptions={['One household per dwelling unit.', 'Net density covers residential plots only; add roads, open space and facilities for gross land.', 'Replacement of old stock and backlog of overcrowding are not added.', '1 acre = 9.68 kanal (LDA BZR 1.1).']}
      />}
    />
  );
}
