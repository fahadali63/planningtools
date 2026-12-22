import { Bar } from 'react-chartjs-2';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { CellInput, NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource, missingSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { rationalQ, weightedC, detentionVolume } from '../../calc/hydraulics';
import { fmt, num } from '../../lib/format';

export default function Stormwater() {
  const d = { roof: useDefault('c_roof'), paved: useDefault('c_paved'), gravel: useDefault('c_gravel'), bare: useDefault('c_bare'), lawn: useDefault('c_lawn'), agri: useDefault('c_agri') };
  const covers = [
    { key: 'roof', name: 'Roofs' }, { key: 'paved', name: 'Paved roads / parking' }, { key: 'gravel', name: 'Gravel / kacha' }, { key: 'bare', name: 'Bare soil' }, { key: 'lawn', name: 'Lawns / parks' }, { key: 'agri', name: 'Agricultural land' },
  ] as const;
  const [s, set, reset] = usePersisted('stormwater', {
    i: '', duration: '30',
    C: Object.fromEntries(covers.map((c) => [c.key, String(d[c.key])])) as Record<string, string>,
    before: { roof: '0', paved: '0.5', gravel: '0', bare: '1', lawn: '0', agri: '8.5' } as Record<string, string>,
    after: { roof: '3.5', paved: '3', gravel: '0.5', bare: '0', lawn: '3', agri: '0' } as Record<string, string>,
  });
  const iErr = validateNumber(s.i, { min: 0 });
  const cellErr = covers.some((c) => validateNumber(s.C[c.key], { min: 0, max: 1 }) || validateNumber(s.before[c.key] || '0', { min: 0 }) || validateNumber(s.after[c.key] || '0', { min: 0 }));
  const error = String(s.i).trim() === '' ? null : iErr || (cellErr ? 'Check the land cover table: C between 0 and 1, areas zero or more.' : validateNumber(s.duration, { min: 1 }));
  let res: { Cb: number; Ca: number; Ab: number; Aa: number; Qb: number; Qa: number; V: number } | null = null;
  let err2 = error;
  if (!error && String(s.i).trim() !== '') {
    try {
      const parts = (src: Record<string, string>) => covers.map((c) => ({ name: c.name, areaHa: num(src[c.key] || '0'), C: num(s.C[c.key]) }));
      const pb = parts(s.before), pa = parts(s.after);
      const Ab = pb.reduce((a, p) => a + p.areaHa, 0), Aa = pa.reduce((a, p) => a + p.areaHa, 0);
      const Cb = weightedC(pb), Ca = weightedC(pa);
      const Qb = rationalQ(Cb, num(s.i), Ab), Qa = rationalQ(Ca, num(s.i), Aa);
      res = { Cb, Ca, Ab, Aa, Qb, Qa, V: detentionVolume(Qb, Qa, num(s.duration)) };
    } catch (e) { err2 = (e as Error).message; }
  }
  return (
    <ToolPage id="stormwater" onReset={reset} wide
      intro="Peak storm runoff by the Rational method for a site before and after development, with a weighted runoff coefficient from the land cover mix and the storage needed to hold the extra runoff."
      inputs={<div className="space-y-4">
        <FieldGroup title="Storm" cols={2}>
          <NumberField label="Rainfall intensity i" unit="mm/h" notInLibrary value={s.i} onChange={(v) => set({ ...s, i: v })} help="From the IDF curve for your city at a duration equal to the time of concentration." />
          <NumberField label="Storm duration for storage" unit="min" value={s.duration} onChange={(v) => set({ ...s, duration: v })} />
        </FieldGroup>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Land cover</th><th>Runoff C (typical)</th><th>Before (ha)</th><th>After (ha)</th></tr></thead>
            <tbody>{covers.map((c) => (
              <tr key={c.key}><td className="py-1 pr-2">{c.name}</td>
                <td className="pr-2"><CellInput ariaLabel={`C ${c.name}`} value={s.C[c.key]} onChange={(v) => set({ ...s, C: { ...s.C, [c.key]: v } })} /></td>
                <td className="pr-2"><CellInput ariaLabel={`Before ${c.name}`} value={s.before[c.key]} onChange={(v) => set({ ...s, before: { ...s.before, [c.key]: v } })} /></td>
                <td><CellInput ariaLabel={`After ${c.name}`} value={s.after[c.key]} onChange={(v) => set({ ...s, after: { ...s.after, [c.key]: v } })} /></td></tr>))}
            </tbody>
          </table>
        </div>
      </div>}
      result={<ResultCard title="Peak runoff" fileName="fpro-stormwater" error={err2}
        empty={String(s.i).trim() === '' ? 'Rainfall intensity is not in the library. Enter the design intensity for your city (mm/h) to calculate.' : null}
        inputs={[{ label: 'Intensity', value: `${s.i} mm/h` }, { label: 'Duration', value: `${s.duration} min` }, ...covers.map((c) => ({ label: c.name, value: `C ${s.C[c.key]}; before ${s.before[c.key]} ha; after ${s.after[c.key]} ha` }))]}
        results={res ? [
          { label: 'Peak flow after', value: res.Qa, unit: 'm³/s', primary: true, digits: 3 },
          { label: 'Increase in peak flow', value: res.Qa - res.Qb, unit: 'm³/s', primary: true, digits: 3, tone: res.Qa > res.Qb ? 'bad' : 'good' },
          { label: 'Storage needed', value: res.V, unit: 'm³', primary: true, digits: 0 },
          { label: 'Peak flow before', value: res.Qb, unit: 'm³/s', digits: 3 },
          { label: 'Weighted C before', value: res.Cb, digits: 3 },
          { label: 'Weighted C after', value: res.Ca, digits: 3 },
          { label: 'Peak flow after', value: res.Qa * 1000, unit: 'L/s', digits: 0 },
          { label: 'Peak flow after', value: res.Qa / 0.028316846592, unit: 'cusec', digits: 1 },
        ] : []}
        method="Rational method with area-weighted runoff coefficient"
        formula={['Q = C i A / 360  (Q m³/s, i mm/h, A ha)', 'C weighted = sum(Ci Ai) / sum(Ai)', 'Storage = (Q after - Q before) x storm duration (simple rectangular hydrograph)']}
        sources={[formulaSource('Rational method (Q = CiA)'), typicalSource('Runoff coefficients (Settings)'), missingSource('rainfall intensity (enter from IDF data)')]}
        assumptions={['Rational method suits small catchments (roughly under 80 ha).', 'Intensity is for a duration equal to the time of concentration.', 'Storage estimate is a first-cut; use a hydrograph method for design.']}
      >
        {res && <div className="h-56"><Bar data={{ labels: ['Before', 'After'], datasets: [{ label: 'Peak flow (m³/s)', data: [+res.Qb.toFixed(4), +res.Qa.toFixed(4)], backgroundColor: ['#b8b8bd', '#0f0f11'] }] }} options={{ plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: 'm³/s' } } } }} /></div>}
        {res && <p className="text-xs text-slate-500">Areas: before {fmt(res.Ab)} ha, after {fmt(res.Aa)} ha.</p>}
      </ResultCard>}
    />
  );
}
