import { ToolPage } from '../../components/ToolPage';
import { NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { SourceBadge, formulaSource } from '../../components/SourceBadge';
import { Accordion } from '../../components/Accordion';
import { usePersisted } from '../../lib/storage';
import { STANDARDS } from '../../data/library';
import { citeRule } from '../../data/types';
import { fmt, num } from '../../lib/format';

interface Fac { facility: string; population_per_unit: number; site_min_ha: number; site_max_ha: number }

const FAC = STANDARDS.filter((s) => s.category === 'facilities');
const BEDS = STANDARDS.find((s) => s.category === 'facilities-beds')!;
const GRAVE = STANDARDS.find((s) => s.category === 'facilities-graveyard')!;
const PARKS_TOTAL = STANDARDS.find((s) => s.topic === 'open space - total')!;

export default function Facilities() {
  const [s, set, reset] = usePersisted('facilities', { pop: '100000', overrides: {} as Record<string, string> });
  const error = validateNumber(s.pop, { min: 1 });
  const P = num(s.pop);
  const rows = error ? [] : FAC.map((f) => {
    const v = f.value as Fac;
    const per = s.overrides[f.id] ? num(s.overrides[f.id]) : v.population_per_unit;
    const exact = P / per;
    const count = Math.max(0, Math.ceil(exact - 1e-9));
    return { f, v, per, exact, count, landMin: count * v.site_min_ha, landMax: count * v.site_max_ha };
  });
  const beds = (BEDS.value as { medium_term_beds_per_1000: number; long_term_beds_per_1000: number });
  const g = GRAVE.value as { acres_per_1000: number };
  const pt = PARKS_TOTAL.value as { min_ha_per_1000: number; max_ha_per_1000: number };
  const totalMin = rows.reduce((a, r) => a + r.landMin, 0);
  const totalMax = rows.reduce((a, r) => a + r.landMax, 0);

  return (
    <ToolPage id="facilities" onReset={reset} wide
      intro="Number of schools, health units, mosques, parks and public services a population needs, with land area, from the National Reference Manual in your library. You can change any population-per-facility value; the library value stays shown."
      inputs={<div className="grid gap-3 sm:grid-cols-[260px_1fr] sm:items-end">
        <NumberField label="Population served" unit="people" value={s.pop} onChange={(v) => set({ ...s, pop: v })} />
        <p className="text-xs text-slate-500">Rounding: a facility is added for any part of its catchment (counts are rounded up). Grey "library" values can be overridden in the table below.</p>
      </div>}
      result={<ResultCard title="Facilities requirement" fileName="fpro-facilities" error={error}
        inputs={[{ label: 'Population', value: fmt(P, 0) }]}
        results={error ? [] : [
          { label: 'Land for listed facilities', value: `${fmt(totalMin, 1)} - ${fmt(totalMax, 1)}`, unit: 'ha', primary: true },
          { label: 'Hospital beds (medium term)', value: (P / 1000) * beds.medium_term_beds_per_1000, unit: 'beds', primary: true, digits: 0 },
          { label: 'Graveyard area', value: (P / 1000) * g.acres_per_1000, unit: 'acres', primary: true, digits: 1 },
          { label: 'Hospital beds (long-term goal)', value: (P / 1000) * beds.long_term_beds_per_1000, unit: 'beds', digits: 0 },
          { label: 'All passive parks (total guide)', value: `${fmt((P / 1000) * pt.min_ha_per_1000, 1)} - ${fmt((P / 1000) * pt.max_ha_per_1000, 1)}`, unit: 'ha' },
        ]}
        method="Population threshold method (facilities = population / population per facility)"
        formula={['facilities = ceil(population / population served per facility)', 'land = facilities x site area (min - max)', 'beds = population / 1000 x beds per 1000', 'graveyard = population / 1000 x 0.595 acres']}
        sources={[...FAC.slice(0, 1).map(citeRule), citeRule(BEDS), citeRule(GRAVE), formulaSource('Threshold population method')]}
        assumptions={['NRM (1986) values; "future 1995-2005" column for schools, Sixth Five-Year-Plan objective for BHU/RHC.', 'Parks of each level are counted separately; NRM total guide is 0.485-0.862 ha per 1,000 people.', 'Colleges, hospitals above RHC level and post offices depend on city or district level and are listed in the Rules library.', 'Local authority standards may differ; check housing scheme rules for minimum % of area.']}
        extraSheets={[{ name: 'Facilities', rows: [['Facility', 'Population per facility', 'Exact need', 'Facilities (rounded up)', 'Site min (ha)', 'Site max (ha)', 'Land min (ha)', 'Land max (ha)', 'Source'], ...rows.map((r) => [r.v.facility, r.per, +r.exact.toFixed(2), r.count, r.v.site_min_ha, r.v.site_max_ha, +r.landMin.toFixed(3), +r.landMax.toFixed(3), `${r.f.document}, ${r.f.clause}, p.${r.f.page}`])] }]}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1">Facility</th><th className="text-right">Population per facility</th><th className="text-right">Needed</th><th className="text-right">Site each (ha)</th><th className="text-right">Land (ha)</th><th className="pl-3">Source</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.f.id} className="group border-b border-navy-950/[0.06] align-top">
                  <td className="py-1.5 font-medium text-navy-950"><span className="">{r.v.facility}</span></td>
                  <td className="text-right"><input aria-label={`Population per ${r.v.facility}`} inputMode="decimal" className="w-24 rounded border border-navy-950/[0.08] px-1.5 py-0.5 text-right tabular-nums" placeholder={String(r.v.population_per_unit)} value={s.overrides[r.f.id] ?? ''} onChange={(e) => set({ ...s, overrides: { ...s.overrides, [r.f.id]: e.target.value } })} /><div className="text-[10px] text-slate-400">library: {fmt(r.v.population_per_unit, 0)}</div></td>
                  <td className="text-right font-medium tabular-nums">{r.count}<div className="text-[10px] font-normal text-slate-400">{fmt(r.exact, 2)}</div></td>
                  <td className="text-right tabular-nums">{r.v.site_min_ha === r.v.site_max_ha ? fmt(r.v.site_min_ha, 3) : `${fmt(r.v.site_min_ha, 3)}-${fmt(r.v.site_max_ha, 3)}`}</td>
                  <td className="text-right tabular-nums">{fmt(r.landMin, 2)}-{fmt(r.landMax, 2)}</td>
                  <td className="pl-3 text-[11px] text-[#2f7d4f]">{r.f.clause}, p. {r.f.page}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Accordion title="Full source details for each facility">
          <ul className="space-y-2">{FAC.map((f) => <li key={f.id}><SourceBadge source={citeRule(f)} /><p className="mt-0.5 text-xs text-slate-600">{f.plain_english}</p></li>)}</ul>
        </Accordion>
      </ResultCard>}
    />
  );
}
