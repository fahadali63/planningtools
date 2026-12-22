// Generic weighted composite index (multi-criteria scoring).
// Each criterion is min-max normalised across the items (or scaled from a fixed range),
// flipped when lower is better, then combined with weights: score = 100 x sum(w n) / sum(w).
import { Plus, Trash2 } from 'lucide-react';
import { ToolPage } from './ToolPage';
import { ResultCard } from './ResultCard';
import { CellInput } from './InputField';
import { formulaSource, typicalSource } from './SourceBadge';
import { usePersisted } from '../lib/storage';
import { Figure, lbl, lblInk, MUSTARD } from './Drawing';

export interface Criterion { name: string; weight: string; better: 'high' | 'low'; min?: string; max?: string }
export interface Item { name: string; values: string[] }

export interface IndexConfig {
  id: string;
  intro: string;
  itemLabel: string;
  criteria: Criterion[];
  items: Item[];
  /** Fixed scale (e.g. 1-5 scores) instead of min-max across items. */
  scale?: [number, number];
  classes?: { min: number; label: string; tone?: 'good' | 'bad' }[];
  method: string;
  formula?: string[];
  assumptions: string[];
  weightSource?: string;
}

const C = ['#0f0f11', '#f25c54', '#5c5f66', '#b8b8bd', '#3f3f43', '#dcdce0', '#ababb0', '#7c7c82'];

export function computeIndex(criteria: Criterion[], items: Item[], scale?: [number, number]) {
  const w = criteria.map((c) => Math.max(0, Number(c.weight) || 0));
  const W = w.reduce((a, b) => a + b, 0) || 1;
  const cols = criteria.map((_, j) => items.map((it) => Number(it.values[j])));
  const parts = items.map((it, i) => criteria.map((c, j) => {
    const v = cols[j][i];
    if (!Number.isFinite(v)) return 0;
    const lo = scale ? scale[0] : c.min !== undefined && c.min !== '' ? Number(c.min) : Math.min(...cols[j].filter(Number.isFinite));
    const hi = scale ? scale[1] : c.max !== undefined && c.max !== '' ? Number(c.max) : Math.max(...cols[j].filter(Number.isFinite));
    let n = hi > lo ? (v - lo) / (hi - lo) : 1;
    n = Math.min(1, Math.max(0, n));
    if (c.better === 'low') n = 1 - n;
    return (100 * w[j] * n) / W;
  }));
  const scores = parts.map((p) => p.reduce((a, b) => a + b, 0));
  const order = scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  const rank = scores.map((_, i) => order.indexOf(i) + 1);
  return { parts, scores, rank, order, weightsPct: w.map((x) => (100 * x) / W) };
}

export function makeIndex(cfg: IndexConfig) {
  return function IndexTool() {
    const [s, set, reset] = usePersisted(`idx-${cfg.id}`, { criteria: cfg.criteria, items: cfg.items });
    const { criteria, items } = s;
    const r = computeIndex(criteria, items, cfg.scale);
    const cls = (v: number) => cfg.classes?.slice().sort((a, b) => b.min - a.min).find((c) => v >= c.min);
    const setC = (j: number, p: Partial<Criterion>) => set({ ...s, criteria: criteria.map((c, k) => (k === j ? { ...c, ...p } : c)) });
    const setV = (i: number, j: number, v: string) => set({ ...s, items: items.map((it, k) => (k === i ? { ...it, values: it.values.map((x, m) => (m === j ? v : x)) } : it)) });

    const BAR = 360, rowH = 30, H = 40 + items.length * rowH + 40;
    return (
      <ToolPage id={cfg.id} onReset={reset} wide intro={cfg.intro} inputs={null}
        result={
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-navy-950/[0.08] px-5 py-4 text-sm font-medium text-navy-950">Criteria, weights and values</div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="align-bottom text-left text-xs text-slate-500">
                      <th className="px-3 py-2 font-normal">{cfg.itemLabel}</th>
                      {criteria.map((c, j) => (
                        <th key={j} className="min-w-[140px] px-2 py-2 font-normal">
                          <input aria-label="Criterion name" value={c.name} onChange={(e) => setC(j, { name: e.target.value })} className="mb-1 h-8 w-full rounded-[10px] border border-transparent bg-slate-100 px-2.5 focus:border-navy-950 focus:bg-white text-sm text-navy-950" />
                          <div className="flex items-center gap-1">
                            <div className="w-14 shrink-0"><CellInput ariaLabel={`Weight of ${c.name}`} value={c.weight} onChange={(v) => setC(j, { weight: v })} /></div>
                            <select aria-label="Better when" value={c.better} onChange={(e) => setC(j, { better: e.target.value as 'high' | 'low' })} className="h-9 rounded-md border border-navy-950/[0.1] bg-white px-1 text-xs">
                              <option value="high">high is better</option><option value="low">low is better</option>
                            </select>
                            <button type="button" aria-label="Remove criterion" onClick={() => set({ criteria: criteria.filter((_, k) => k !== j), items: items.map((it) => ({ ...it, values: it.values.filter((_, k) => k !== j) })) })} className="grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:text-bad"><Trash2 size={14} strokeWidth={1.5} /></button>
                          </div>
                          <div className="mt-1 font-mono text-[11px]">weight {r.weightsPct[j]?.toFixed(0)}%</div>
                        </th>
                      ))}
                      <th className="px-3 py-2 font-normal">Score</th><th className="px-3 py-2 font-normal">Rank</th><th />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it, i) => (
                      <tr key={i} className="border-t border-navy-950/[0.06]">
                        <td className="px-2 py-1.5"><input aria-label={cfg.itemLabel} value={it.name} onChange={(e) => set({ ...s, items: items.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)) })} className="h-9 w-full min-w-[140px] rounded-[10px] border border-transparent bg-slate-100 px-2.5 focus:border-navy-950 focus:bg-white" /></td>
                        {criteria.map((_, j) => <td key={j} className="px-2 py-1.5"><CellInput ariaLabel={`${it.name} value ${j + 1}`} value={it.values[j] ?? ''} onChange={(v) => setV(i, j, v)} /></td>)}
                        <td className="num px-3 font-medium text-navy-950">{r.scores[i].toFixed(1)}</td>
                        <td className="num px-3 text-slate-600">{r.rank[i]}</td>
                        <td><button type="button" aria-label="Remove row" onClick={() => set({ ...s, items: items.filter((_, k) => k !== i) })} className="grid h-9 w-9 place-items-center rounded-md text-slate-400 hover:text-bad"><Trash2 size={14} strokeWidth={1.5} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex gap-2 border-t border-navy-950/[0.08] px-5 py-3">
                <button type="button" onClick={() => set({ ...s, items: [...items, { name: `${cfg.itemLabel} ${items.length + 1}`, values: criteria.map(() => '') }] })} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm hover:bg-slate-100"><Plus size={15} strokeWidth={1.5} /> Add {cfg.itemLabel.toLowerCase()}</button>
                <button type="button" onClick={() => set({ criteria: [...criteria, { name: 'New criterion', weight: '1', better: 'high' }], items: items.map((it) => ({ ...it, values: [...it.values, ''] })) })} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm hover:bg-slate-100"><Plus size={15} strokeWidth={1.5} /> Add criterion</button>
              </div>
            </section>

            <Figure title="Score build-up" note="each bar split by criterion contribution" w={BAR + 260} h={H} label="Bar chart of composite scores by item">
              {criteria.map((c, j) => (
                <g key={j} transform={`translate(${160 + j * 110},14)`}><rect width={10} height={10} fill={C[j % C.length]} /><text x={14} y={9} style={lbl}>{c.name.slice(0, 13)}</text></g>
              ))}
              {r.order.map((i, k) => {
                let x = 160;
                return (
                  <g key={i} transform={`translate(0,${40 + k * rowH})`}>
                    <text x={150} y={15} textAnchor="end" style={k === 0 ? lblInk : lbl}>{items[i].name.slice(0, 20)}</text>
                    {r.parts[i].map((p, j) => { const wpx = (p / 100) * BAR; const el = <rect key={j} x={x} y={4} width={Math.max(0, wpx)} height={16} fill={C[j % C.length]} stroke="#fff" strokeWidth={0.5} />; x += wpx; return el; })}
                    <text x={x + 8} y={16} style={k === 0 ? { ...lblInk, fontWeight: 600 } : lbl}>{r.scores[i].toFixed(1)}{cls(r.scores[i]) ? ` · ${cls(r.scores[i])!.label}` : ''}</text>
                  </g>
                );
              })}
              <line x1={160 + BAR} y1={34} x2={160 + BAR} y2={H - 30} stroke={MUSTARD} strokeDasharray="3 3" />
              <text x={160 + BAR} y={H - 16} textAnchor="middle" style={lbl}>100</text>
            </Figure>

            <ResultCard title={`${cfg.itemLabel} ranking`} fileName={`fpro-${cfg.id}`}
              inputs={criteria.map((c, j) => ({ label: `${c.name} (weight ${r.weightsPct[j]?.toFixed(0)}%, ${c.better} is better)`, value: items.map((it) => `${it.name}: ${it.values[j] || '-'}`).join('; ') }))}
              results={r.order.map((i, k) => ({ label: `${k + 1}. ${items[i].name}`, value: r.scores[i], unit: cls(r.scores[i])?.label ?? 'of 100', digits: 1, primary: k === 0, tone: cls(r.scores[i])?.tone }))}
              method={cfg.method}
              formula={cfg.formula ?? [cfg.scale ? `n = (value - ${cfg.scale[0]}) / (${cfg.scale[1]} - ${cfg.scale[0]}); flipped (1 - n) when low is better` : 'n = (value - min) / (max - min) across the rows; flipped (1 - n) when low is better', 'score = 100 x sum(weight x n) / sum(weights)']}
              sources={[formulaSource(cfg.method), typicalSource(cfg.weightSource ?? 'Criteria and weights (edit for your study)')]}
              assumptions={cfg.assumptions}
            />
          </div>
        }
      />
    );
  };
}
