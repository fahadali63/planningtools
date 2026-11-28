import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { cutFillGrid } from '../../calc/construction';
import { fmt, num } from '../../lib/format';

const SAMPLE = `101.2, 101.0, 100.7, 100.5\n100.9, 100.6, 100.4, 100.1\n100.5, 100.3, 100.0, 99.8\n100.2, 99.9, 99.7, 99.5`;

export default function CutFill() {
  const [s, set, reset] = usePersisted('cut-fill', { text: SAMPLE, target: '100.3', dx: '10', dy: '10', unit: 'm' });
  let error = validateNumber(s.target, { min: -1e6 }) || validateNumber(s.dx, { min: 0.01 }) || validateNumber(s.dy, { min: 0.01 });
  let r: ReturnType<typeof cutFillGrid> | null = null;
  let levels: number[][] = [];
  if (!error) {
    try {
      levels = s.text.trim().split(/\r?\n/).map((l) => l.trim().split(/[,\t;\s]+/).filter(Boolean).map((v) => num(v)));
      r = cutFillGrid(levels, num(s.target), num(s.dx), num(s.dy));
    } catch (e) { error = (e as Error).message; }
  }
  const u = s.unit;
  const max = levels.length ? Math.max(...levels.flat().map((v) => Math.abs(v - num(s.target))), 0.001) : 1;
  return (
    <ToolPage id="cut-fill" onReset={reset}
      intro="Earthwork volumes by the grid method: enter spot levels at grid corners and the target (formation) level. Mixed cells use the standard transition formula."
      inputs={<>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700">Spot levels <span className="font-normal text-slate-500">(rows of the grid, {u})</span></label>
          <textarea value={s.text} onChange={(e) => set({ ...s, text: e.target.value })} rows={7} spellCheck={false} className="rounded-lg border border-navy-950/[0.14] px-3 py-2 font-mono text-xs" />
          <span className="text-xs text-slate-500">Sample levels shown. Paste from Excel; one grid row per line.</span>
        </div>
        <FieldGroup title="Grid">
          <SelectField label="Length unit" value={s.unit} onChange={(v) => set({ ...s, unit: v })} options={[{ value: 'm', label: 'Metres' }, { value: 'ft', label: 'Feet' }]} />
          <NumberField label="Target level" unit={u} min={-1e6} value={s.target} onChange={(v) => set({ ...s, target: v })} />
          <NumberField label="Grid spacing X" unit={u} value={s.dx} onChange={(v) => set({ ...s, dx: v })} />
          <NumberField label="Grid spacing Y" unit={u} value={s.dy} onChange={(v) => set({ ...s, dy: v })} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Cut and fill" fileName="fpro-cut-fill" error={error}
        inputs={[{ label: 'Grid', value: `${levels.length} x ${levels[0]?.length ?? 0} points` }, { label: 'Target level', value: `${s.target} ${u}` }, { label: 'Spacing', value: `${s.dx} x ${s.dy} ${u}` }]}
        results={r ? [
          { label: 'Cut volume', value: r.cut, unit: `${u}³`, primary: true, digits: 1 },
          { label: 'Fill volume', value: r.fill, unit: `${u}³`, primary: true, digits: 1 },
          { label: r.net >= 0 ? 'Net surplus (cut > fill)' : 'Net shortage (import fill)', value: Math.abs(r.net), unit: `${u}³`, primary: true, digits: 1, tone: r.net >= 0 ? 'good' : 'bad' },
          { label: 'Cells', value: r.cells.length, digits: 0 },
          { label: 'Cell area', value: r.cellArea, unit: `${u}²`, digits: 2 },
          ...(u === 'ft' ? [{ label: 'Net volume', value: Math.abs(r.net) / 27, unit: 'cubic yards', digits: 1 }] : [{ label: 'Net volume', value: Math.abs(r.net) * 35.3147, unit: 'cft', digits: 0 }]),
        ] : []}
        method="Grid (borrow-pit) method with transition cells"
        formula={['h = existing level - target level at each corner (+ cut, - fill)', 'uniform cell: V = A x (h1 + h2 + h3 + h4) / 4', 'mixed cell: Cut = A (Σh+)² / (4 Σ|h|), Fill = A (Σh-)² / (4 Σ|h|)']}
        sources={[formulaSource('Grid method for earthwork volumes')]}
        assumptions={['Ground varies linearly between grid points.', 'Bulking and shrinkage factors are not applied.', 'All rows must have the same number of points.']}
      >
        {r && (
          <div>
            <p className="mb-1 text-xs text-slate-500">Grid map (red = cut, blue = fill)</p>
            <div className="inline-grid gap-0.5" style={{ gridTemplateColumns: `repeat(${levels[0].length}, minmax(44px, 1fr))` }}>
              {levels.flatMap((row, i) => row.map((v, j) => {
                const h = v - num(s.target);
                const a = Math.min(1, Math.abs(h) / max);
                return <div key={`${i}-${j}`} title={`${v}`} className="rounded px-1 py-1 text-center text-[10px] tabular-nums" style={{ background: h >= 0 ? `rgba(200,16,46,${0.15 + a * 0.6})` : `rgba(11,11,12,${0.15 + a * 0.6})` }}>{h >= 0 ? '+' : ''}{fmt(h, 2)}</div>;
              }))}
            </div>
          </div>
        )}
      </ResultCard>}
    />
  );
}
