import { AlertTriangle } from 'lucide-react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard, type ResultItem } from '../../components/ResultCard';
import { SourceBadge, missingSource, formulaSource } from '../../components/SourceBadge';
import { Accordion } from '../../components/Accordion';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { buildingEnvelope } from '../../calc/rules';
import { toSqft, sqftToLdaMarla, type AreaUnit } from '../../calc/units';
import { RULES } from '../../data/library';
import { citeRule } from '../../data/types';
import { fmt, num } from '../../lib/format';
import { Chip } from '../../components/ui';
import { PlotPlan } from '../../components/PlotPlan';

const LAND_USES = [
  { value: 'residential', label: 'Residential house' },
  { value: 'apartment', label: 'Apartment building' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'public_building', label: 'Public building site' },
  { value: 'industrial', label: 'Industrial' },
];
const AREA_TYPES: Record<string, { value: string; label: string }[]> = {
  residential: [{ value: 'approved_scheme', label: 'Approved scheme' }, { value: 'established_built_up', label: 'Established built-up area' }, { value: 'predominantly_open', label: 'Predominantly open area' }],
  apartment: [{ value: 'approved_scheme', label: 'Approved scheme / apartment site' }],
  commercial: [{ value: 'converted_or_commercial_road', label: 'Converted plot / commercial road / CBD (3.1.1)' }, { value: 'civic_commercial_centre', label: 'Main civic or commercial centre (3.3.2)' }],
  public_building: [{ value: 'approved_scheme', label: 'Public building site in approved scheme' }],
  industrial: [{ value: 'approved_scheme', label: 'Industrial estate / approved scheme' }, { value: 'established_built_up', label: 'Industrial zone in built-up area' }],
};

export default function BuildingEnvelope() {
  const marlaSetting = useSettings((s) => s.marlaSqft);
  const [s, set, reset] = usePersisted('building-envelope', { size: '10', unit: 'marla' as AreaUnit, road: '30', frontage: '35', landUse: 'residential', areaType: 'approved_scheme' });
  const areaTypes = AREA_TYPES[s.landUse] ?? AREA_TYPES.residential;
  const areaType = areaTypes.some((a) => a.value === s.areaType) ? s.areaType : areaTypes[0].value;
  const err = validateNumber(s.size, { min: 0 }) || validateNumber(s.road, { min: 0 });
  const sqft = err ? 0 : toSqft(num(s.size), s.unit, marlaSetting);
  const ldaMarla = sqftToLdaMarla(sqft);
  const env = err ? null : buildingEnvelope(RULES, sqft, ldaMarla, num(s.road), s.landUse, areaType);
  const v = env?.values;
  const found = !!(env && (env.envelopeRule || env.setbackRule));

  const lenItem = (label: string, val: number | null | undefined, note?: string, primary = false): ResultItem =>
    val === null || val === undefined ? { label, value: note ?? 'Not in library: enter value', primary } : { label, value: val, dim: 'length', primary, note };

  const results: ResultItem[] = !env || !found ? [] : [
    { label: 'Maximum height', value: typeof v?.max_height_ft === 'number' ? v.max_height_ft : v?.zone === 'Skyscraper' ? 'Above 300 ft (CAA NOC)' : 'Not in library: enter value', dim: typeof v?.max_height_ft === 'number' ? 'length' : undefined, primary: true },
    { label: 'Maximum FAR', value: typeof v?.max_far === 'number' ? `1 : ${v.max_far}` : v?.max_far ? String(v.max_far) : 'Not specified (N.A)', primary: true },
    { label: 'Maximum ground coverage', value: v?.max_coverage_pct ?? 'Not in library: enter value', unit: typeof v?.max_coverage_pct === 'number' ? '%' : '', primary: true },
    { label: 'Maximum storeys', value: v?.max_storeys != null ? String(v.max_storeys) : 'Not specified' },
    ...(v?.zone ? [{ label: 'Height zone', value: v.zone } as ResultItem] : []),
    lenItem('Building line (front)', v?.building_line_ft, v?.building_line_note ?? (areaType === 'civic_commercial_centre' ? 'Not required' : undefined)),
    lenItem('Rear space', v?.rear_ft === null && v?.side_note ? undefined : v?.rear_ft, v?.rear_ft == null ? 'Not required' : undefined),
    lenItem('Side space', v?.side_ft, v?.side_ft == null ? (v?.side_note ?? 'Not required') : v?.side_note),
    { label: 'Plot area', value: sqft, dim: 'area' },
    { label: 'Plot size (LDA marla, 225 sq ft)', value: ldaMarla, unit: 'marla', digits: 2 },
    { label: 'Max ground floor area', value: env.maxGroundFloorSqft, dim: 'area' },
    { label: 'Max total floor area (by FAR)', value: env.maxTotalFloorSqft, dim: 'area' },
    { label: 'Floors that FAR allows at full coverage', value: env.floorsByFar, unit: 'floors', digits: 1 },
    ...(v?.parking ? [{ label: 'Parking', value: v.parking } as ResultItem] : []),
  ];

  const sources = [env?.envelopeRule, env?.setbackRule].filter((r, i, a) => r && a.indexOf(r) === i).map((r) => citeRule(r!));
  if (env && found) sources.push(formulaSource('Floor areas: plot area x coverage %, plot area x FAR'));
  if (!found) sources.push(missingSource('no matching rule for this plot size, road and land use'));

  return (
    <ToolPage
      id="building-envelope" onReset={reset}
      intro="Check how much you can build on a plot: height, FAR, ground coverage, setbacks and storeys. Values come only from the LDA Building and Zoning Regulations in your library; the rule that applied is shown."
      inputs={<>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Common plot sizes">
          {[5, 7, 10, 20, 40].map((m) => <Chip key={m} active={s.unit === 'marla' && num(s.size) === m} onClick={() => set({ ...s, size: String(m), unit: 'marla' })}>{m >= 20 ? `${m / 20} kanal` : `${m} marla`}</Chip>)}
        </div>
        <FieldGroup title="Plot">
          <NumberField label="Plot size" value={s.size} onChange={(x) => set({ ...s, size: x })} />
          <SelectField label="Unit" value={s.unit} onChange={(u) => set({ ...s, unit: u })} options={[{ value: 'marla', label: 'Marla' }, { value: 'kanal', label: 'Kanal' }, { value: 'sqft', label: 'Sq ft' }, { value: 'sqyd', label: 'Sq yd' }, { value: 'sqm', label: 'Sq m' }, { value: 'acre', label: 'Acre' }]} />
          <NumberField label="Road right of way (ROW)" unit="ft" value={s.road} onChange={(x) => set({ ...s, road: x })} help="Width between opposite property lines" />
          <NumberField label="Plot frontage" unit="ft" allowEmpty value={s.frontage} onChange={(x) => set({ ...s, frontage: x })} help="Only for the drawing; depth = area / frontage" />
        </FieldGroup>
        <FieldGroup title="Use and location" cols={1}>
          <SelectField label="Land use" value={s.landUse} onChange={(lu) => set({ ...s, landUse: lu, areaType: AREA_TYPES[lu][0].value })} options={LAND_USES} />
          <SelectField label="Area type" value={areaType} onChange={(a) => set({ ...s, areaType: a })} options={areaTypes} />
        </FieldGroup>
        {marlaSetting !== 225 && <p className="rounded-lg bg-gold-50 px-3 py-2 text-xs text-gold-700">Your marla setting is {marlaSetting} sq ft. LDA rules use 225 sq ft, so the plot is converted to {fmt(ldaMarla)} LDA marla before matching.</p>}
      </>}
      result={
        <ResultCard title="Building envelope" fileName="fpro-building-envelope" error={err}
          empty={!err && !found ? 'Not found in library for this combination. Enter values from the authority, or check land use, plot size and road width.' : null}
          inputs={[{ label: 'Plot size', value: `${s.size} ${s.unit} (${fmt(sqft)} sq ft)` }, { label: 'Road ROW', value: `${s.road} ft` }, { label: 'Land use', value: LAND_USES.find((l) => l.value === s.landUse)?.label ?? s.landUse }, { label: 'Area type', value: areaTypes.find((a) => a.value === areaType)?.label ?? areaType }]}
          results={results}
          method="Rule lookup in rules.json by land use, area type, plot size band and road width; floor areas by Standard formula"
          formula={['Max ground floor area = plot area x max coverage %', 'Max total floor area = plot area x FAR', 'Floors at full coverage = total floor area / ground floor area', 'Skyscraper FAR = 0.04 x height (ft) (BZR 3.1.1)']}
          sources={sources}
          assumptions={[
            'Plot size bands use the LDA marla (225 sq ft) as in the regulations.',
            ...(env?.notes ?? []),
            'Only the first matching rule per item is used; special areas (e.g. Government House precincts, Shahrah-e-Quaid-e-Azam, List A road notifications, CAA limits) may override these values.',
            'Basement counts in FAR for houses (BZR 2.2.3a).',
          ]}
        >
          {env && found && num(s.frontage) > 0 && typeof v?.rear_ft !== 'undefined' && (
            <figure className="rounded-[20px] bg-slate-100 px-3 pb-4 pt-5 sm:px-5">
              <PlotPlan theme="light" className="h-auto w-full"
                width={num(s.frontage)} depth={sqft / num(s.frontage)} road={num(s.road)}
                front={typeof v?.building_line_ft === 'number' ? v.building_line_ft : 0} rear={v?.rear_ft ?? 0}
                sideLeft={v?.side_note?.includes('both') ? v?.side_ft ?? 0 : 0} sideRight={v?.side_ft ?? 0}
                coveragePct={typeof v?.max_coverage_pct === 'number' ? v.max_coverage_pct : null}
                setbackRef={env.setbackRule ? `§ ${env.setbackRule.clause} · p ${env.setbackRule.page}` : undefined}
                coverageRef={env.envelopeRule ? `§ ${env.envelopeRule.clause} · p ${env.envelopeRule.page}` : undefined} />
              <figcaption className="mt-1 text-center text-xs text-slate-500">Setback footprint for a {fmt(num(s.frontage), 1)} ft frontage. The coral area is where the building may stand on the ground floor.</figcaption>
            </figure>
          )}
          {env && env.related.length > 0 && (
            <Accordion title={`Other rules that apply (${env.related.length})`} icon={AlertTriangle}>
              <ul className="space-y-2">
                {env.related.slice(0, 20).map((r) => <li key={r.id}><p className="text-sm">{r.plain_english}</p><SourceBadge source={citeRule(r)} /></li>)}
              </ul>
            </Accordion>
          )}
          {[env?.envelopeRule, env?.setbackRule].some((r) => r?.conflict) && (
            <p className="rounded-lg bg-bad/[0.05] px-3 py-2 text-xs text-bad"><b>Conflict flagged in library:</b> {[env?.envelopeRule?.conflict, env?.setbackRule?.conflict].filter(Boolean).join(' ')}</p>
          )}
        </ResultCard>
      }
    />
  );
}
