import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { SeriesInput } from '../../components/SeriesInput';
import { usePersisted } from '../../lib/storage';
import { fmt } from '../../lib/format';

const SAMPLE = 'site, area_acres, road_km, price_lakh_per_kanal, flood_risk_1to5, distance_city_km\nMauza Kot, 48, 0.3, 35, 2, 9\nChak 12, 120, 1.8, 18, 4, 16\nRiverside, 65, 0.6, 22, 5, 7\nCanal View, 40, 0.1, 55, 1, 5\nNew Bypass, 85, 0.2, 28, 2, 12';

interface Rule { col: string; min: string; max: string }

export default function SiteFinder() {
  const [s, set, reset] = usePersisted<{ data: string; rules: Rule[] }>('site-finder', { data: SAMPLE, rules: [{ col: 'area_acres', min: '40', max: '' }, { col: 'road_km', min: '', max: '0.5' }, { col: 'flood_risk_1to5', min: '', max: '3' }] });
  const lines = s.data.trim().split(/\r?\n/).filter(Boolean);
  const head = (lines[0] ?? '').split(',').map((x) => x.trim());
  const rows = lines.slice(1).map((l) => l.split(',').map((x) => x.trim()));
  const numCols = head.slice(1).filter((_, j) => rows.every((r) => Number.isFinite(Number(r[j + 1]))));
  const rules = s.rules.filter((r) => head.includes(r.col));
  const res = rows.map((r) => {
    const fails = rules.filter((ru) => { const v = Number(r[head.indexOf(ru.col)]); return (ru.min !== '' && v < Number(ru.min)) || (ru.max !== '' && v > Number(ru.max)); }).map((ru) => ru.col);
    return { name: r[0], fails };
  });
  const pass = res.filter((x) => !x.fails.length);
  const err = rows.length < 1 || head.length < 2 ? 'Paste a table: a header row, then one site per row (name first).' : null;
  const upd = (i: number, p: Partial<Rule>) => set({ ...s, rules: s.rules.map((r, j) => (j === i ? { ...r, ...p } : r)) });
  return (
    <ToolPage id="site-finder" onReset={reset}
      intro="Screen candidate sites against must-have conditions before ranking them: minimum area, maximum distance to a road, flood risk, price. Paste a table of sites with any numeric columns, set the limits, and see which sites pass. Rank the survivors with Site Selection (AHP)."
      inputs={<>
        <SeriesInput label="Sites table (CSV with a header row)" value={s.data} onChange={(v) => set({ ...s, data: v })} rows={8} help={`${rows.length} sites, ${numCols.length} numeric columns. Sample values are illustrative.`} />
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_72px_72px_28px] gap-2 text-xs text-slate-500"><span>Condition on</span><span>At least</span><span>At most</span></div>
          {s.rules.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_72px_72px_28px] items-center gap-2">
              <select aria-label="Column" value={r.col} onChange={(e) => upd(i, { col: e.target.value })} className="h-9 min-w-0 rounded-md border border-navy-950/[0.14] bg-white px-2 text-sm">{numCols.map((c) => <option key={c}>{c}</option>)}</select>
              <input aria-label="Minimum" value={r.min} onChange={(e) => upd(i, { min: e.target.value })} className="num h-9 rounded-md border border-navy-950/[0.14] px-2 text-right text-sm" />
              <input aria-label="Maximum" value={r.max} onChange={(e) => upd(i, { max: e.target.value })} className="num h-9 rounded-md border border-navy-950/[0.14] px-2 text-right text-sm" />
              <button type="button" aria-label="Remove" onClick={() => set({ ...s, rules: s.rules.filter((_, j) => j !== i) })} className="h-9 text-slate-400 hover:text-[#b3261e]">×</button>
            </div>
          ))}
          <button type="button" onClick={() => set({ ...s, rules: [...s.rules, { col: numCols[0] ?? '', min: '', max: '' }] })} className="h-8 rounded-md px-2 text-sm hover:bg-slate-100">+ Add condition</button>
        </div>
      </>}
      result={<ResultCard title="Site screening" fileName="fpro-site-finder" error={err}
        inputs={rules.map((r) => ({ label: r.col, value: `${r.min !== '' ? '≥ ' + r.min : ''} ${r.max !== '' ? '≤ ' + r.max : ''}`.trim() }))}
        results={err ? [] : [
          { label: 'Sites that pass every condition', value: pass.length, unit: `of ${rows.length}`, digits: 0, primary: true, note: pass.map((p) => p.name).join(', ') },
          ...res.map((r) => ({ label: r.name, value: r.fails.length ? `Fails: ${r.fails.join(', ')}` : 'Passes', tone: (r.fails.length ? 'bad' : 'good') as 'good' | 'bad' })),
        ]}
        method="Constraint (screening) analysis: each site must meet every minimum and maximum"
        formula={['site passes if min ≤ value ≤ max for every condition']}
        sources={[formulaSource('Sieve / constraint mapping (McHarg-style screening)')]}
        assumptions={['Screening removes sites; it does not rank them. Use Site Selection (AHP) next.', `${fmt(rules.length, 0)} conditions applied.`]}
      />}
    />
  );
}
