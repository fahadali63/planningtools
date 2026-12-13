import { Bar } from 'react-chartjs-2';
import { CheckCircle2, XCircle, MinusCircle } from 'lucide-react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { landUseBreakdown, checkPct, type LandUseItem } from '../../calc/planning';
import { STANDARDS } from '../../data/library';
import { citeRule } from '../../data/types';
import { fmt, num, pct } from '../../lib/format';
import { PALETTE } from '../../lib/charts';

interface Req { min?: number | null; max?: number | null; note?: string }
interface Cat { id: string; label: string; minKanal: number; maxKanal: number | null; open_space: Req; graveyard: Req; commercial: Req; public_buildings: Req; parking?: Req; plot_size: string; internal_road_ft: number; major_road_ft: number | string }

const STD = {
  phs22: STANDARDS.find((s) => s.id === 'punjab-phs-2022-std-001')!,
  phs14: STANDARDS.find((s) => s.id === 'lda-phs-2014-std-001')!,
};

const FIELDS: { key: string; label: string; saleable: boolean; req?: keyof Cat }[] = [
  { key: 'residential', label: 'Residential plots', saleable: true },
  { key: 'commercial', label: 'Commercial', saleable: true, req: 'commercial' },
  { key: 'roads', label: 'Roads and streets', saleable: false },
  { key: 'open_space', label: 'Parks / open space', saleable: false, req: 'open_space' },
  { key: 'graveyard', label: 'Graveyard', saleable: false, req: 'graveyard' },
  { key: 'public_buildings', label: 'Public buildings', saleable: false, req: 'public_buildings' },
  { key: 'parking', label: 'Parking (apartment schemes)', saleable: false, req: 'parking' },
  { key: 'utilities', label: 'Utilities / solid waste / other', saleable: false },
];

export default function SchemeLandUse() {
  const [s, set, reset] = usePersisted('scheme-landuse', {
    doc: 'phs22' as 'phs22' | 'phs14', category: 'auto', unit: 'kanal',
    areas: { residential: '300', commercial: '25', roads: '120', open_space: '40', graveyard: '10', public_buildings: '15', parking: '0', utilities: '5' } as Record<string, string>,
  });
  const std = STD[s.doc];
  const cats = (std.value as { categories: Cat[] }).categories;
  const errs = FIELDS.map((f) => validateNumber(s.areas[f.key] ?? '', { min: 0, allowEmpty: true }));
  const err = errs.find(Boolean) ?? null;

  let breakdown: ReturnType<typeof landUseBreakdown> | null = null;
  let error = err;
  if (!error) {
    try {
      breakdown = landUseBreakdown(FIELDS.map((f) => ({ key: f.key, label: f.label, area: num(s.areas[f.key] || '0') || 0, saleable: f.saleable } as LandUseItem)));
    } catch (e) { error = (e as Error).message; }
  }
  const totalKanal = breakdown?.total ?? 0;
  const autoCat = cats.filter((c) => c.id !== 'farm' && c.id !== 'apartment').find((c) => totalKanal >= c.minKanal && (c.maxKanal === null || totalKanal < c.maxKanal));
  const cat = s.category === 'auto' ? autoCat : cats.find((c) => c.id === s.category);

  const checks = breakdown && cat ? FIELDS.filter((f) => f.req).map((f) => {
    const row = breakdown!.rows.find((r) => r.key === f.key)!;
    const req = (cat[f.req!] as Req | undefined) ?? {};
    const res = checkPct(row.pct, req);
    return { label: f.label, pct: row.pct, req, res };
  }).filter((c) => !(c.label.startsWith('Parking') && c.req.min == null)) : [];
  const fails = checks.filter((c) => c.res === 'fail').length;

  const reqText = (r: Req) => [r.min != null ? `min ${r.min}%` : '', r.max != null ? `max ${r.max}%` : ''].filter(Boolean).join(', ') || 'no limit in table';

  return (
    <ToolPage
      id="scheme-landuse" onReset={reset}
      intro="Enter the area of each land use in a housing scheme. Get the percentage breakdown, saleable vs non-saleable area, and a pass/fail check against the planning standards in your library."
      inputs={<>
        <SelectField label="Rules to check against" value={s.doc} onChange={(d) => set({ ...s, doc: d, category: 'auto' })} options={[{ value: 'phs22', label: 'Punjab Private Housing Schemes Rules 2022' }, { value: 'phs14', label: 'LDA Private Housing Schemes Rules 2014 (amended 2017)' }]} />
        <SelectField label="Scheme category" value={s.category} onChange={(c) => set({ ...s, category: c })} options={[{ value: 'auto', label: `Automatic by total area${autoCat ? ` (${autoCat.label})` : ''}` }, ...cats.map((c) => ({ value: c.id, label: c.label }))]} />
        <FieldGroup title="Areas (kanal)">
          {FIELDS.map((f, i) => <NumberField key={f.key} label={f.label} unit="kanal" allowEmpty value={s.areas[f.key] ?? ''} onChange={(v) => set({ ...s, areas: { ...s.areas, [f.key]: v } })} className={errs[i] ? '' : ''} />)}
        </FieldGroup>
      </>}
      result={
        <ResultCard title="Land use breakdown" fileName="fpro-scheme-landuse" error={error}
          inputs={FIELDS.map((f) => ({ label: f.label, value: `${s.areas[f.key] || 0} kanal` }))}
          results={breakdown ? [
            { label: 'Total scheme area', value: breakdown.total, unit: 'kanal', primary: true },
            { label: 'Saleable area', value: breakdown.saleable, unit: `kanal (${pct(breakdown.saleablePct)})`, primary: true },
            { label: 'Standards check', value: cat ? (fails === 0 ? 'All pass' : `${fails} fail`) : 'Pick a category', primary: true, tone: cat ? (fails === 0 ? 'good' : 'bad') : 'neutral' },
            { label: 'Non-saleable area', value: breakdown.nonSaleable, unit: 'kanal' },
            { label: 'Total in acres', value: breakdown.total / 9.68, unit: 'acre', note: '9.68 kanal per acre (BZR 1.1)' },
            ...(cat ? [{ label: 'Max residential plot size', value: cat.plot_size }, { label: 'Min internal road ROW', value: cat.internal_road_ft, unit: 'ft' }, { label: 'Min major road ROW', value: String(cat.major_road_ft), unit: 'ft' }] : []),
          ] : []}
          method="Percentage of total area; comparison with library planning standards"
          formula={['share % = land use area / total area x 100', 'saleable = residential + commercial', 'pass if share >= min and share <= max']}
          sources={[citeRule(std), formulaSource('Percentage breakdown')]}
          assumptions={['Saleable area = residential + commercial plots.', 'Park percentage excludes green belts within road ROW (PHS 2022 rule 10(1)(b)(xiii)).', 'Category is chosen from total area unless you pick one. Farm and apartment schemes must be picked manually.', ...(std.note ? [std.note] : [])]}
        >
          {breakdown && (
            <div className="grid gap-4 xl:grid-cols-2">
              <div className="h-64"><Bar data={{ labels: breakdown.rows.map((r) => r.label), datasets: [{ label: '% of scheme', data: breakdown.rows.map((r) => +r.pct.toFixed(2)), backgroundColor: breakdown.rows.map((_, i) => PALETTE[i % PALETTE.length]) }] }} options={{ indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: '% of total area' } } } }} /></div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1">Land use</th><th className="text-right">Area (kanal)</th><th className="text-right">Share</th><th className="pl-3">Check</th></tr></thead>
                  <tbody>
                    {breakdown.rows.map((r) => {
                      const c = checks.find((x) => x.label === r.label);
                      return (
                        <tr key={r.key} className="border-b border-navy-950/[0.06]">
                          <td className="py-1.5">{r.label}</td><td className="text-right tabular-nums">{fmt(r.area)}</td><td className="text-right tabular-nums">{pct(r.pct)}</td>
                          <td className="pl-3 text-xs">{c ? (
                            <span className={`inline-flex items-center gap-1 font-medium ${c.res === 'pass' ? 'text-[#2f7d4f]' : c.res === 'fail' ? 'text-[#b3261e]' : 'text-slate-500'}`}>
                              {c.res === 'pass' ? <CheckCircle2 size={14} /> : c.res === 'fail' ? <XCircle size={14} /> : <MinusCircle size={14} />}{c.res} <span className="font-normal text-slate-500">({reqText(c.req)})</span>
                            </span>) : <span className="text-slate-400">-</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {std.conflict && <p className="mt-2 rounded-lg bg-[#b3261e]/[0.05] px-3 py-1.5 text-xs text-[#b3261e]"><b>Conflict:</b> {std.conflict}</p>}
              </div>
            </div>
          )}
        </ResultCard>
      }
    />
  );
}
