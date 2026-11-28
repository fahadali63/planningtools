import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { SeriesInput } from '../../components/SeriesInput';
import { Figure, lbl, lblInk, INK, MUSTARD, MUTED } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { parseNumbers, linreg } from '../../calc/stats2';
import { fmt } from '../../lib/format';

const SAMPLE = '2008 14948\n2013 21112\n2018 26926\n2023 35854';

export default function LandChange() {
  const [s, set, reset] = usePersisted('land-change', { data: SAMPLE, unit: 'acres', pop: '' });
  const rows = parseNumbers(s.data).filter((r) => r.length >= 2).sort((a, b) => a[0] - b[0]);
  const err = rows.length < 2 ? 'Enter at least two year, area pairs.' : null;
  const per = rows.slice(1).map((r, i) => { const p = rows[i]; const yrs = r[0] - p[0]; return { from: p[0], to: r[0], add: r[1] - p[1], perYr: (r[1] - p[1]) / yrs, rate: ((r[1] / p[1]) ** (1 / yrs) - 1) * 100 }; });
  const first = rows[0], last = rows[rows.length - 1];
  const cagr = rows.length >= 2 ? ((last[1] / first[1]) ** (1 / (last[0] - first[0])) - 1) * 100 : 0;
  const fit = rows.length >= 2 ? linreg(rows.map((r) => r[0]), rows.map((r) => r[1])) : null;
  const W = 680, H = 280, x0 = 60, y0 = 230, maxV = Math.max(...rows.map((r) => r[1]), 1) * 1.1;
  const bw = Math.min(90, 520 / Math.max(rows.length, 1));
  return (
    <ToolPage id="land-change" onReset={reset}
      intro="Track land conversion over time: built-up area (or any land use) at several dates, mapped from satellite images or LUC surveys. The tool gives the land added in each period, the yearly conversion rate and the growth trend. The sample is the established built-up area series from the SDZ training example in your project files."
      inputs={<>
        <SeriesInput label={`Year, area (${s.unit})`} value={s.data} onChange={(v) => set({ ...s, data: v })} rows={8} help={`${rows.length} dates read`} />
        <label className="block text-[13px] text-navy-900">Unit
          <select value={s.unit} onChange={(e) => set({ ...s, unit: e.target.value })} className="mt-1.5 h-10 w-full rounded-[10px] border border-navy-950/[0.14] bg-white px-3 text-sm"><option>acres</option><option>hectares</option><option>kanal</option><option>sq km</option></select>
        </label>
      </>}
      result={<>
        {!err && (
          <Figure title="Built-up area over time" note={`${fmt(cagr, 2)}% a year compound`} w={W} h={H} label="Bar chart of area by year">
            <line x1={x0} y1={y0} x2={W - 20} y2={y0} stroke={INK} />
            {rows.map((r, i) => { const x = x0 + 20 + i * (bw + 30); const h = (r[1] / maxV) * 190; return (
              <g key={r[0]}>
                <rect x={x} y={y0 - h} width={bw} height={h} fill={i === rows.length - 1 ? MUSTARD : 'rgba(11,11,12,0.12)'} stroke={INK} strokeWidth={0.5} />
                {i > 0 && <rect x={x} y={y0 - h} width={bw} height={(per[i - 1].add / maxV) * 190} fill="url(#fp-hatch-ink)" />}
                <text x={x + bw / 2} y={y0 + 16} textAnchor="middle" style={lblInk}>{r[0]}</text>
                <text x={x + bw / 2} y={y0 - h - 6} textAnchor="middle" style={lbl}>{fmt(r[1], 0)}</text>
              </g>); })}
            <text x={W - 20} y={24} textAnchor="end" style={{ ...lbl, fill: MUTED }}>hatched = land converted since the previous date</text>
          </Figure>
        )}
        <ResultCard title="Land conversion" fileName="fpro-land-change" error={err}
          inputs={rows.map((r) => ({ label: String(r[0]), value: `${r[1]} ${s.unit}` }))}
          results={!err && fit ? [
            { label: 'Total converted', value: last[1] - first[1], unit: `${s.unit} (${first[0]}-${last[0]})`, digits: 0, primary: true },
            { label: 'Compound growth', value: cagr, unit: '% per year', digits: 2, primary: true },
            { label: 'Average conversion', value: fit.b, unit: `${s.unit} per year (trend)`, digits: 0 },
            ...per.map((p) => ({ label: `${p.from}-${p.to}`, value: p.add, unit: `${s.unit} · ${fmt(p.perYr, 0)}/yr · ${fmt(p.rate, 2)}%/yr`, digits: 0 })),
            { label: `Trend value in ${last[0] + 10}`, value: fit.a + fit.b * (last[0] + 10), unit: s.unit, digits: 0 },
          ] : []}
          method="Period differences, compound annual growth and a linear trend"
          formula={['added = A_t2 - A_t1', 'rate = (A_t2 / A_t1)^(1 / years) - 1', 'trend: least squares A = a + b x year']}
          sources={[formulaSource('Change detection arithmetic; CAGR; linear regression')]}
          assumptions={['Areas must come from the same method and resolution at each date, or changes partly reflect mapping differences.', 'To see where conversion happens, compare the maps in GIS; this tool works with totals.']}
        />
      </>}
    />
  );
}
