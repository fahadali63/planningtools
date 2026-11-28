import { Doughnut } from 'react-chartjs-2';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, missingSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { constructionCost } from '../../calc/construction';
import { fmtRs, num } from '../../lib/format';
import { PALETTE } from '../../lib/charts';

export default function ConstructionCost() {
  const [s, set, reset] = usePersisted('construction-cost', { area: '2250', grey: '', finish: '', roads: '0', roadRate: '', services: '0', servRate: '', cont: '5', fees: '3' });
  const keys = ['area', 'grey', 'finish', 'roads', 'roadRate', 'services', 'servRate', 'cont', 'fees'] as const;
  const missing = s.grey.trim() === '' || s.finish.trim() === '';
  const error = keys.map((k) => validateNumber(s[k], { min: 0, allowEmpty: true })).find(Boolean) ?? null;
  const c = error || missing ? null : constructionCost({ coveredSqft: num(s.area), greyRate: num(s.grey), finishRate: num(s.finish), roadsRft: num(s.roads || '0'), roadRate: num(s.roadRate || '0'), servicesRft: num(s.services || '0'), servicesRate: num(s.servRate || '0'), contingencyPct: num(s.cont || '0'), feesPct: num(s.fees || '0') });
  return (
    <ToolPage id="construction-cost" onReset={reset}
      intro="Construction cost from covered area and the rates you enter: grey structure, finishing, plus roads and services per running foot, contingency and professional fees. Market rates are not in the library."
      inputs={<>
        <FieldGroup title="Building">
          <NumberField label="Covered area" unit="sq ft" value={s.area} onChange={(v) => set({ ...s, area: v })} />
          <NumberField label="Grey structure rate" unit="Rs/sq ft" notInLibrary value={s.grey} onChange={(v) => set({ ...s, grey: v })} />
          <NumberField label="Finishing rate" unit="Rs/sq ft" notInLibrary value={s.finish} onChange={(v) => set({ ...s, finish: v })} />
        </FieldGroup>
        <FieldGroup title="External works (optional)">
          <NumberField label="Road length" unit="rft" allowEmpty value={s.roads} onChange={(v) => set({ ...s, roads: v })} />
          <NumberField label="Road rate" unit="Rs/rft" allowEmpty value={s.roadRate} onChange={(v) => set({ ...s, roadRate: v })} />
          <NumberField label="Services length" unit="rft" allowEmpty value={s.services} onChange={(v) => set({ ...s, services: v })} help="Water, sewer, drains, electric" />
          <NumberField label="Services rate" unit="Rs/rft" allowEmpty value={s.servRate} onChange={(v) => set({ ...s, servRate: v })} />
        </FieldGroup>
        <FieldGroup title="Add-ons">
          <NumberField label="Contingency" unit="%" value={s.cont} onChange={(v) => set({ ...s, cont: v })} />
          <NumberField label="Design / supervision fees" unit="%" value={s.fees} onChange={(v) => set({ ...s, fees: v })} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Construction cost" fileName="fpro-construction-cost" error={error}
        empty={!error && missing ? 'Enter your grey structure and finishing rates (Rs per sq ft). Current market rates are not in the library.' : null}
        inputs={keys.map((k) => ({ label: k, value: s[k] || '0' }))}
        results={c ? [
          { label: 'Total cost', value: fmtRs(c.total), primary: true },
          { label: 'Cost per sq ft (all-in)', value: fmtRs(c.perSqft), primary: true },
          { label: 'Building cost', value: fmtRs(c.grey + c.finishing), primary: true },
          { label: 'Grey structure', value: fmtRs(c.grey) },
          { label: 'Finishing', value: fmtRs(c.finishing) },
          { label: 'Roads', value: fmtRs(c.roads) },
          { label: 'Services', value: fmtRs(c.services) },
          { label: 'Contingency', value: fmtRs(c.contingency) },
          { label: 'Fees', value: fmtRs(c.fees) },
        ] : []}
        method="Unit-rate estimate"
        formula={['grey = area x grey rate; finishing = area x finishing rate', 'external = length x rate per running foot', 'total = base x (1 + contingency % + fees %)']}
        sources={[formulaSource('Unit-rate cost estimate'), missingSource('all rates (user entered)')]}
        assumptions={['Rates include labour and material.', 'Land, approvals and financing costs are excluded; use the Feasibility tool for those.']}
      >
        {c && <div className="mx-auto h-56 max-w-sm"><Doughnut data={{ labels: ['Grey', 'Finishing', 'Roads', 'Services', 'Contingency', 'Fees'], datasets: [{ data: [c.grey, c.finishing, c.roads, c.services, c.contingency, c.fees].map((v) => Math.round(v)), backgroundColor: PALETTE }] }} options={{ plugins: { legend: { position: 'right' } } }} /></div>}
      </ResultCard>}
    />
  );
}
