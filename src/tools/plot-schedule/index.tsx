import { Plus, Trash2 } from 'lucide-react';
import { Doughnut } from 'react-chartjs-2';
import { ToolPage } from '../../components/ToolPage';
import { CellInput, NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { plotSchedule } from '../../calc/planning';
import { fmt, num, pct } from '../../lib/format';
import { PALETTE } from '../../lib/charts';

export default function PlotScheduleTool() {
  const marla = useSettings((s) => s.marlaSqft);
  const [s, set, reset] = usePersisted('plot-schedule', {
    scheme: '500',
    rows: [['3 marla', '3', '120'], ['5 marla', '5', '300'], ['10 marla', '10', '200'], ['1 kanal', '20', '80'], ['2 kanal', '40', '20']] as string[][],
  });
  const rowErr = s.rows.some((r) => validateNumber(r[1], { min: 0 }) || validateNumber(r[2], { min: 0 }));
  const schemeErr = validateNumber(s.scheme, { min: 0, allowEmpty: true });
  const error = rowErr ? 'Every row needs a size and a count (zero or more).' : schemeErr;
  const res = error ? null : plotSchedule(s.rows.map((r) => ({ name: r[0] || 'Plots', sizeMarla: num(r[1]), count: num(r[2]) })), marla, s.scheme ? num(s.scheme) : null);
  const setCell = (i: number, j: number, v: string) => set({ ...s, rows: s.rows.map((r, ri) => (ri === i ? r.map((c, ci) => (ci === j ? v : c)) : r)) });

  return (
    <ToolPage id="plot-schedule" onReset={reset}
      intro="List plot categories and how many of each. Get total plot area, the share of each category, and saleable area as a share of the scheme."
      inputs={<>
        <NumberField label="Total scheme area (optional)" unit="kanal" allowEmpty value={s.scheme} onChange={(v) => set({ ...s, scheme: v })} />
        <div>
          <div className="mb-1 grid grid-cols-[1fr_70px_80px_28px] gap-2 text-xs text-slate-500"><span>Category</span><span>Marla</span><span>Count</span><span /></div>
          <div className="space-y-2">
            {s.rows.map((r, i) => (
              <div key={i} className="grid grid-cols-[1fr_70px_80px_28px] items-center gap-2">
                <input aria-label={`Name ${i + 1}`} value={r[0]} onChange={(e) => setCell(i, 0, e.target.value)} className="w-full rounded-md border border-navy-950/[0.14] px-2 py-1 text-sm" />
                <CellInput ariaLabel={`Size ${i + 1}`} value={r[1]} onChange={(v) => setCell(i, 1, v)} />
                <CellInput ariaLabel={`Count ${i + 1}`} value={r[2]} onChange={(v) => setCell(i, 2, v)} />
                <button type="button" aria-label="Remove row" onClick={() => set({ ...s, rows: s.rows.filter((_, ri) => ri !== i) })} className="text-slate-400 hover:text-[#b3261e]"><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => set({ ...s, rows: [...s.rows, ['', '', '']] })} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-navy-950"><Plus size={14} /> Add category</button>
        </div>
      </>}
      result={<ResultCard title="Plot schedule" fileName="fpro-plot-schedule" error={error}
        inputs={[{ label: 'Scheme area', value: s.scheme ? `${s.scheme} kanal` : 'not given' }, ...s.rows.map((r) => ({ label: r[0] || 'Plots', value: `${r[2]} x ${r[1]} marla` }))]}
        results={res ? [
          { label: 'Total plots', value: res.totalPlots, unit: 'plots', primary: true, digits: 0 },
          { label: 'Total plot area', value: res.totalKanal, unit: 'kanal', primary: true },
          { label: 'Saleable share of scheme', value: res.saleablePctOfScheme === null ? 'Enter scheme area' : res.saleablePctOfScheme, unit: res.saleablePctOfScheme === null ? '' : '%', primary: true, digits: 1 },
          { label: 'Total plot area', value: res.totalSqft, dim: 'area' },
          { label: 'Total plot area (marla)', value: res.totalMarla, unit: 'marla' },
        ] : []}
        method="Sum of plot areas by category"
        formula={['category area = size x count', 'share % = category area / total plot area x 100', 'saleable share = total plot area / scheme area x 100']}
        sources={[formulaSource('Area totals and shares')]}
        assumptions={[`Marla = ${marla} sq ft (your setting); kanal = 20 marla.`, 'All listed plots are treated as saleable. Add commercial plots as their own rows if needed.']}
        extraSheets={res ? [{ name: 'Schedule', rows: [['Category', 'Size (marla)', 'Count', 'Area (marla)', 'Area (sq ft)', 'Share of area %', 'Share of plots %'], ...res.rows.map((r) => [r.name, r.sizeMarla, r.count, r.areaMarla, r.areaSqft, +r.sharePct.toFixed(2), +r.plotSharePct.toFixed(2)])] }] : []}
      >
        {res && (
          <div className="grid gap-4 lg:grid-cols-[1fr_240px]">
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1">Category</th><th className="text-right">Count</th><th className="text-right">Area (kanal)</th><th className="text-right">Share of area</th><th className="text-right">Share of plots</th></tr></thead>
              <tbody>{res.rows.map((r, i) => <tr key={i} className="border-b border-navy-950/[0.06]"><td className="py-1.5">{r.name}</td><td className="text-right tabular-nums">{fmt(r.count, 0)}</td><td className="text-right tabular-nums">{fmt(r.areaMarla / 20)}</td><td className="text-right tabular-nums">{pct(r.sharePct)}</td><td className="text-right tabular-nums">{pct(r.plotSharePct)}</td></tr>)}</tbody>
            </table></div>
            <div className="h-56"><Doughnut data={{ labels: res.rows.map((r) => r.name), datasets: [{ data: res.rows.map((r) => r.areaMarla), backgroundColor: PALETTE }] }} options={{ plugins: { legend: { position: 'bottom' } } }} /></div>
          </div>
        )}
      </ResultCard>}
    />
  );
}
