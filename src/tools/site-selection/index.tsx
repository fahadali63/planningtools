import { Plus, Trash2 } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { ToolPage } from '../../components/ToolPage';
import { CellInput } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { Accordion } from '../../components/Accordion';
import { usePersisted } from '../../lib/storage';
import { ahp, weightedScores } from '../../calc/planning';
import { fmt, num } from '../../lib/format';

const SCALE = [9, 7, 5, 3, 1, 1 / 3, 1 / 5, 1 / 7, 1 / 9];
const lbl = (v: number) => (v >= 1 ? String(Math.round(v)) : `1/${Math.round(1 / v)}`);

export default function SiteSelection() {
  const [s, set, reset] = usePersisted('site-selection', {
    criteria: ['Accessibility', 'Land cost', 'Infrastructure', 'Environment'],
    upper: { '0-1': 3, '0-2': 3, '0-3': 5, '1-2': 1, '1-3': 3, '2-3': 3 } as Record<string, number>,
    sites: [['Site A', '8', '5', '7', '6'], ['Site B', '6', '8', '5', '7'], ['Site C', '7', '6', '8', '5']] as string[][],
  });
  const n = s.criteria.length;
  const matrix = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : i < j ? s.upper[`${i}-${j}`] ?? 1 : 1 / (s.upper[`${j}-${i}`] ?? 1))));
  let error: string | null = null;
  let res: ReturnType<typeof ahp> | null = null;
  try { res = ahp(matrix); } catch (e) { error = (e as Error).message; }
  const scoreErr = s.sites.some((r) => r.slice(1, n + 1).some((v) => !(num(v) >= 0 && num(v) <= 10)));
  if (!error && scoreErr) error = 'Site scores must be between 0 and 10.';
  const scores = res && !error ? weightedScores(res.weights, s.sites.map((r) => r.slice(1, n + 1).map((v) => num(v)))) : [];
  const ranked = s.sites.map((r, i) => ({ name: r[0], score: scores[i] ?? 0 })).sort((a, b) => b.score - a.score);
  const setCrit = (i: number, v: string) => set({ ...s, criteria: s.criteria.map((c, ci) => (ci === i ? v : c)) });
  const addCrit = () => { if (n >= 8) return; set({ ...s, criteria: [...s.criteria, `Criterion ${n + 1}`], sites: s.sites.map((r) => [...r.slice(0, n + 1), '5']) }); };
  const delCrit = (k: number) => {
    if (n <= 2) return;
    const up: Record<string, number> = {};
    for (const [key, v] of Object.entries(s.upper)) { const [i, j] = key.split('-').map(Number); if (i === k || j === k) continue; up[`${i > k ? i - 1 : i}-${j > k ? j - 1 : j}`] = v; }
    set({ ...s, criteria: s.criteria.filter((_, i) => i !== k), upper: up, sites: s.sites.map((r) => r.filter((_, i) => i !== k + 1)) });
  };
  const setScore = (i: number, j: number, v: string) => set({ ...s, sites: s.sites.map((r, ri) => (ri === i ? r.map((c, ci) => (ci === j ? v : c)) : r)) });
  return (
    <ToolPage id="site-selection" onReset={reset} wide
      intro="Rank candidate sites with the Analytic Hierarchy Process: compare criteria in pairs to get weights, check consistency, then score up to 10 sites (0-10) for a weighted ranking."
      inputs={<div className="grid gap-5 xl:grid-cols-2">
        <div>
          <p className="mb-1 text-xs text-slate-500">1. Criteria</p>
          <div className="space-y-1.5">{s.criteria.map((c, i) => (
            <div key={i} className="flex items-center gap-2"><input aria-label={`Criterion ${i + 1}`} value={c} onChange={(e) => setCrit(i, e.target.value)} className="flex-1 rounded-md border border-navy-950/[0.14] px-2 py-1 text-sm" /><button type="button" aria-label="Remove criterion" disabled={n <= 2} onClick={() => delCrit(i)} className="text-slate-400 hover:text-[#a50e27] disabled:opacity-30"><Trash2 size={14} /></button></div>))}</div>
          <button type="button" disabled={n >= 8} onClick={addCrit} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-navy-950"><Plus size={14} /> Add criterion</button>
          <p className="mb-1 mt-4 text-xs text-slate-500">2. Pairwise comparison (row vs column)</p>
          <div className="overflow-x-auto"><table className="text-xs">
            <thead><tr><th /> {s.criteria.map((c, j) => <th key={j} className="px-1 pb-1 font-medium text-slate-600">{c.slice(0, 10)}</th>)}</tr></thead>
            <tbody>{s.criteria.map((c, i) => (
              <tr key={i}><th className="pr-2 text-left font-medium text-slate-600">{c.slice(0, 14)}</th>
                {s.criteria.map((_, j) => <td key={j} className="p-0.5">{i === j ? <span className="block w-14 text-center text-slate-400">1</span> : i < j ? (
                  <select aria-label={`${c} vs ${s.criteria[j]}`} value={s.upper[`${i}-${j}`] ?? 1} onChange={(e) => set({ ...s, upper: { ...s.upper, [`${i}-${j}`]: Number(e.target.value) } })} className="w-14 rounded border border-navy-950/[0.14] px-0.5 py-0.5">
                    {SCALE.map((v) => <option key={v} value={v}>{lbl(v)}</option>)}
                  </select>) : <span className="block w-14 text-center text-slate-500">{lbl(matrix[i][j])}</span>}</td>)}
              </tr>))}</tbody>
          </table></div>
          <p className="mt-1 text-[11px] text-slate-500">Saaty scale: 1 equal, 3 moderate, 5 strong, 7 very strong, 9 extreme importance of the row over the column; fractions mean the column is more important.</p>
        </div>
        <div>
          <p className="mb-1 text-xs text-slate-500">3. Score each site (0-10, higher is better)</p>
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-[10px] text-slate-500"><th>Site</th>{s.criteria.map((c, j) => <th key={j} className="px-1">{c.slice(0, 10)}</th>)}<th /></tr></thead>
            <tbody>{s.sites.map((r, i) => (
              <tr key={i}><td className="py-0.5 pr-1"><input aria-label="Site name" value={r[0]} onChange={(e) => setScore(i, 0, e.target.value)} className="w-24 rounded-md border border-navy-950/[0.14] px-2 py-1 text-sm" /></td>
                {s.criteria.map((_, j) => <td key={j} className="px-0.5"><CellInput ariaLabel={`${r[0]} ${s.criteria[j]}`} value={r[j + 1] ?? ''} onChange={(v) => setScore(i, j + 1, v)} /></td>)}
                <td><button type="button" aria-label="Remove site" onClick={() => set({ ...s, sites: s.sites.filter((_, ri) => ri !== i) })} className="text-slate-400 hover:text-[#a50e27]"><Trash2 size={14} /></button></td></tr>))}</tbody>
          </table></div>
          <button type="button" disabled={s.sites.length >= 10} onClick={() => set({ ...s, sites: [...s.sites, [`Site ${String.fromCharCode(65 + s.sites.length)}`, ...s.criteria.map(() => '5')]] })} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-navy-950 disabled:opacity-40"><Plus size={14} /> Add site (max 10)</button>
        </div>
      </div>}
      result={<ResultCard title="Site ranking" fileName="fpro-site-selection" error={error}
        inputs={[...s.criteria.map((c) => ({ label: 'Criterion', value: c })), ...s.sites.map((r) => ({ label: r[0], value: r.slice(1).join(', ') }))]}
        results={res && !error ? [
          { label: 'Best site', value: ranked[0]?.name ?? '-', primary: true, note: `Score ${fmt(ranked[0]?.score, 2)} / 10` },
          { label: 'Consistency ratio CR', value: res.CR, primary: true, digits: 3, tone: res.CR <= 0.1 ? 'good' : 'bad', note: res.CR <= 0.1 ? 'Acceptable (CR ≤ 0.10)' : 'Revise comparisons (CR > 0.10)' },
          { label: 'λ max', value: res.lambdaMax, primary: true, digits: 3 },
          ...s.criteria.map((c, i) => ({ label: `Weight: ${c}`, value: res!.weights[i] * 100, unit: '%', digits: 1 })),
          { label: 'Consistency index CI', value: res.CI, digits: 4 },
          { label: 'Random index RI (Saaty)', value: res.RI, digits: 2 },
        ] : []}
        method="Analytic Hierarchy Process (Saaty) + weighted sum"
        formula={['weights = principal eigenvector of the pairwise matrix (normalised)', 'λmax = mean of (A w)_i / w_i', 'CI = (λmax - n) / (n - 1); CR = CI / RI', 'site score = Σ weight_j x score_j']}
        sources={[formulaSource('AHP (Saaty 1980) with Saaty random index'), formulaSource('Weighted linear combination')]}
        assumptions={['Scores use the same 0-10 scale for every criterion (10 = best). Convert costs so that cheaper scores higher.', 'CR above 0.10 means the comparisons are inconsistent.']}
      >
        {res && !error && (<>
          <ol className="space-y-1.5">{ranked.map((r, i) => (
            <li key={r.name + i} className="group flex items-center gap-3 rounded-lg border border-navy-950/[0.06] px-3 py-1.5">
              <span className={`num grid h-6 w-6 place-items-center rounded-md font-mono text-xs ${i === 0 ? 'bg-gold-400 text-navy-950' : 'text-slate-500'}`}>{i + 1}</span>
              <span className="flex-1 font-medium text-navy-950">{r.name}</span>
              <span className="w-40"><span className="block h-2 rounded bg-slate-100"><span className="block h-2 rounded bg-navy-600" style={{ width: `${r.score * 10}%` }} /></span></span>
              <span className="w-12 text-right font-medium tabular-nums">{fmt(r.score, 2)}</span>
            </li>))}</ol>
          <Accordion title="Criteria weights chart">
            <div className="h-56"><Bar data={{ labels: s.criteria, datasets: [{ label: 'Weight %', data: res.weights.map((w) => +(w * 100).toFixed(2)), backgroundColor: '#f2b92b' }] }} options={{ plugins: { legend: { display: false } } }} /></div>
          </Accordion>
        </>)}
      </ResultCard>}
    />
  );
}
