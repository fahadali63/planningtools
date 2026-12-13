import { Plus, Trash2 } from 'lucide-react';
import { Line } from 'react-chartjs-2';
import { ToolPage } from '../../components/ToolPage';
import { CellInput, NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { project } from '../../calc/population';
import { fmt, num } from '../../lib/format';
import { PALETTE } from '../../lib/charts';

export default function Population() {
  const [s, set, reset] = usePersisted('population', { census: [['1998', '100000'], ['2017', '150000']] as string[][], target: '2047', step: '5' });
  const err = s.census.some((c) => validateNumber(c[0], { min: 1000 }) || validateNumber(c[1], { min: 1 })) ? 'Each census row needs a year and a population above zero.' : validateNumber(s.target, { min: 1000 }) || validateNumber(s.step, { min: 1 });
  let res: ReturnType<typeof project> | null = null;
  let error = err;
  if (!error) { try { res = project(s.census.map((c) => ({ year: num(c[0]), pop: num(c[1]) })), num(s.target), num(s.step)); } catch (e) { error = (e as Error).message; } }
  const last = res?.rows[res.rows.length - 1];
  const setC = (i: number, j: number, v: string) => set({ ...s, census: s.census.map((r, ri) => (ri === i ? r.map((c, ci) => (ci === j ? v : c)) : r)) });
  const pts = s.census.map((c) => ({ x: num(c[0]), y: num(c[1]) })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));

  return (
    <ToolPage id="population" onReset={reset}
      intro="Project population from two or more census counts you type in. Four standard methods are compared in a chart and table. Logistic needs three equally spaced censuses."
      inputs={<>
        <div>
          <div className="mb-1 grid grid-cols-[90px_1fr_28px] gap-2 text-xs text-slate-500"><span>Year</span><span>Population</span><span /></div>
          <div className="space-y-2">{s.census.map((c, i) => (
            <div key={i} className="grid grid-cols-[90px_1fr_28px] items-center gap-2">
              <CellInput ariaLabel={`Year ${i + 1}`} value={c[0]} onChange={(v) => setC(i, 0, v)} />
              <CellInput ariaLabel={`Population ${i + 1}`} value={c[1]} onChange={(v) => setC(i, 1, v)} />
              <button type="button" aria-label="Remove census" disabled={s.census.length <= 2} onClick={() => set({ ...s, census: s.census.filter((_, ri) => ri !== i) })} className="text-slate-400 hover:text-[#b3261e] disabled:opacity-30"><Trash2 size={15} /></button>
            </div>))}
          </div>
          <button type="button" onClick={() => set({ ...s, census: [...s.census, ['', '']] })} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-navy-950"><Plus size={14} /> Add census year</button>
          <p className="mt-1 text-xs text-slate-500">Example values are only placeholders; type your own census figures.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Project to year" value={s.target} onChange={(v) => set({ ...s, target: v })} />
          <NumberField label="Table step" unit="years" value={s.step} onChange={(v) => set({ ...s, step: v })} />
        </div>
      </>}
      result={<ResultCard title={`Population in ${s.target}`} fileName="fpro-population" error={error}
        inputs={[...s.census.map((c) => ({ label: `Census ${c[0]}`, value: fmt(num(c[1]), 0) })), { label: 'Target year', value: s.target }]}
        results={res && last ? [
          { label: 'Arithmetic', value: last.arithmetic, unit: 'people', primary: true, digits: 0 },
          { label: 'Geometric', value: last.geometric, unit: 'people', primary: true, digits: 0 },
          { label: 'Exponential', value: last.exponential, unit: 'people', primary: true, digits: 0 },
          { label: 'Logistic', value: last.logistic ?? 'Needs 3 equally spaced censuses with slowing growth', unit: last.logistic ? 'people' : '', digits: 0 },
          { label: 'Arithmetic increase k', value: res.k, unit: 'people/year', digits: 0 },
          { label: 'Geometric growth rate r', value: res.r * 100, unit: '% per year', digits: 3 },
          { label: 'Exponential rate', value: res.rExp * 100, unit: '% per year', digits: 3 },
          ...(res.logistic ? [{ label: 'Logistic saturation K', value: res.logistic.K, unit: 'people', digits: 0 }] : []),
        ] : []}
        method="Arithmetic, geometric, exponential and logistic projection"
        formula={['Arithmetic: Pt = Pn + k t, k = (Pn - P1) / (tn - t1)', 'Geometric: Pt = Pn (1 + r)^t, r = (Pn/P1)^(1/n) - 1', 'Exponential: Pt = Pn e^(r t), r = ln(Pn/P1) / n', 'Logistic: P = K / (1 + m e^(-b (t - t0))), K = (2P0P1P2 - P1²(P0+P2)) / (P0P2 - P1²)']}
        sources={[formulaSource('Standard demographic projection methods (arithmetic, geometric, exponential, logistic)')]}
        assumptions={['Rates use the first and last census (average over the whole period).', 'Logistic uses the last three censuses; they must be equally spaced and growth must be slowing.', 'No migration or policy change is modelled separately.']}
        extraSheets={res ? [{ name: 'Projection', rows: [['Year', 'Arithmetic', 'Geometric', 'Exponential', 'Logistic'], ...res.rows.map((r) => [r.year, Math.round(r.arithmetic), Math.round(r.geometric), Math.round(r.exponential), r.logistic === null ? '' : Math.round(r.logistic)])] }] : []}
      >
        {res && (<>
          <div className="h-72"><Line data={{ datasets: [
            { label: 'Census', data: pts, showLine: false, pointRadius: 5, backgroundColor: '#1c1c1e', borderColor: '#1c1c1e' },
            ...(['arithmetic', 'geometric', 'exponential', 'logistic'] as const).map((m, i) => ({ label: m[0].toUpperCase() + m.slice(1), data: res!.rows.filter((r) => r[m] !== null).map((r) => ({ x: r.year, y: r[m] as number })), borderColor: PALETTE[i + 1], backgroundColor: PALETTE[i + 1], borderDash: [[], [], [6, 4], [2, 3]][i], pointRadius: 2, tension: 0.2 })),
          ] }} options={{ parsing: false, scales: { x: { type: 'linear', title: { display: true, text: 'Year' }, ticks: { callback: (v) => String(v) } }, y: { title: { display: true, text: 'Population (people)' } } } }} /></div>
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="border-b text-right text-xs text-slate-500"><th className="py-1 text-left">Year</th><th>Arithmetic</th><th>Geometric</th><th>Exponential</th><th>Logistic</th></tr></thead>
            <tbody>{res.rows.map((r) => <tr key={r.year} className="border-b border-navy-950/[0.06] text-right tabular-nums"><td className="py-1 text-left">{r.year}</td><td>{fmt(r.arithmetic, 0)}</td><td>{fmt(r.geometric, 0)}</td><td>{fmt(r.exponential, 0)}</td><td>{r.logistic === null ? '-' : fmt(r.logistic, 0)}</td></tr>)}</tbody>
          </table></div>
        </>)}
      </ResultCard>}
    />
  );
}
