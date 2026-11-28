import { ToolPage } from '../../components/ToolPage';
import { NumberField, TextField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { SeriesInput } from '../../components/SeriesInput';
import { Figure, lbl, lblInk, INK, MUSTARD } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { parseNumbers, linreg, mannKendall, mean } from '../../calc/stats2';
import { fmt, num } from '../../lib/format';

const SAMPLE = Array.from({ length: 30 }, (_, i) => `${1995 + i} ${(39.6 + i * 0.035 + Math.sin(i * 1.7) * 0.6).toFixed(1)}`).join('\n');

export default function ClimateTrend() {
  const [s, set, reset] = usePersisted('climate-trend', { data: SAMPLE, name: 'Mean June maximum temperature', unit: '°C', to: '2050' });
  const rows = parseNumbers(s.data).filter((r) => r.length >= 2);
  const x = rows.map((r) => r[0]), y = rows.map((r) => r[1]);
  const err = rows.length < 10 ? 'Enter at least 10 year, value pairs.' : null;
  const fit = err ? null : linreg(x, y);
  const mk = err ? null : mannKendall(y);
  const to = num(s.to);
  const proj = fit ? fit.a + fit.b * to : 0;
  const W = 680, H = 280, x0 = 50, y0 = 240;
  const minX = Math.min(...x), maxX = Math.max(to, ...x), minY = Math.min(...y, proj), maxY = Math.max(...y, proj);
  const px = (v: number) => x0 + ((v - minX) / Math.max(maxX - minX, 1)) * 590, py = (v: number) => y0 - ((v - minY) / Math.max(maxY - minY, 1e-9)) * 200;
  return (
    <ToolPage id="climate-trend" onReset={reset}
      intro="See the trend in a climate record (temperature, rainfall, heatwave days) and carry it forward. Paste year and value pairs from PMD data or a climate model download; the tool fits a straight-line trend, tests whether it is significant (Mann-Kendall) and extends it to a planning year."
      inputs={<>
        <TextField label="Variable" value={s.name} onChange={(v) => set({ ...s, name: v })} />
        <TextField label="Unit" value={s.unit} onChange={(v) => set({ ...s, unit: v })} />
        <SeriesInput label="Year, value" value={s.data} onChange={(v) => set({ ...s, data: v })} rows={12} help={`${rows.length} pairs read. Sample values are synthetic.`} />
        <NumberField label="Carry the trend to" unit="year" value={s.to} onChange={(v) => set({ ...s, to: v })} />
      </>}
      result={<>
        {fit && mk && (
          <Figure title={s.name} note={`trend ${fit.b >= 0 ? '+' : ''}${fmt(fit.b * 10, 2)} ${s.unit} per decade`} w={W} h={H} label="Time series with trend line">
            <line x1={x0} y1={y0} x2={W - 20} y2={y0} stroke={INK} />
            <polyline points={rows.map((r) => `${px(r[0])},${py(r[1])}`).join(' ')} fill="none" stroke={INK} strokeWidth={1} />
            <line x1={px(minX)} y1={py(fit.a + fit.b * minX)} x2={px(Math.max(...x))} y2={py(fit.a + fit.b * Math.max(...x))} stroke={MUSTARD} strokeWidth={2} />
            <line x1={px(Math.max(...x))} y1={py(fit.a + fit.b * Math.max(...x))} x2={px(to)} y2={py(proj)} stroke={MUSTARD} strokeWidth={2} strokeDasharray="5 4" />
            <circle cx={px(to)} cy={py(proj)} r={4} fill={MUSTARD} stroke={INK} />
            <text x={px(to) - 6} y={py(proj) - 10} textAnchor="end" style={lblInk}>{fmt(proj, 1)} {s.unit} in {to}</text>
            <text x={x0} y={y0 + 18} style={lbl}>{minX}</text><text x={W - 20} y={y0 + 18} textAnchor="end" style={lbl}>{maxX}</text>
            <text x={x0} y={24} style={lbl}>{fmt(maxY, 1)} {s.unit}</text>
          </Figure>
        )}
        <ResultCard title="Climate trend" fileName="fpro-climate-trend" error={err}
          inputs={[{ label: 'Variable', value: `${s.name} (${s.unit})` }, { label: 'Years', value: rows.length ? `${minX}-${Math.max(...x)}` : '-' }, { label: 'Carried to', value: s.to }]}
          results={fit && mk ? [
            { label: 'Trend per decade', value: fit.b * 10, unit: s.unit, digits: 2, primary: true },
            { label: 'Significant (Mann-Kendall, 95%)', value: mk.significant ? 'Yes' : 'No', primary: true, tone: mk.significant ? 'bad' : 'good', note: `Z = ${fmt(mk.Z, 2)}` },
            { label: `Trend value in ${to}`, value: proj, unit: s.unit, digits: 1 },
            { label: 'Change from the period mean', value: proj - mean(y), unit: s.unit, digits: 1 },
            { label: 'Fit (r²)', value: fit.r2, digits: 2 },
          ] : []}
          method="Least-squares linear trend; Mann-Kendall test for a monotonic trend"
          formula={['y = a + b x', 'S = sum sign(y_j - y_i); Z from S with var = n(n-1)(2n+5)/18; significant if |Z| > 1.96']}
          sources={[formulaSource('Linear regression; Mann (1945), Kendall (1975)')]}
          assumptions={['Extending a straight line is not a climate projection; use downscaled model scenarios (e.g. CMIP6 for Pakistan) for design.', 'Ties are not corrected in the Mann-Kendall variance.']}
        />
      </>}
    />
  );
}
