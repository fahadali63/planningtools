import { ToolPage } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { SeriesInput } from '../../components/SeriesInput';
import { Figure, lbl, lblInk, INK, MUSTARD, MUTED } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { parseNumbers, gumbel } from '../../calc/stats2';
import { fmt, num } from '../../lib/format';

const SAMPLE = '2005 95\n2006 132\n2007 88\n2008 140\n2009 76\n2010 165\n2011 118\n2012 101\n2013 150\n2014 122\n2015 97\n2016 134\n2017 110\n2018 125\n2019 142\n2020 104\n2021 117\n2022 188\n2023 129\n2024 111';

export default function RainFrequency() {
  const [s, set, reset] = usePersisted('rain-frequency', { data: SAMPLE, alert: '120' });
  const rows = parseNumbers(s.data);
  const vals = rows.map((r) => r[r.length - 1]);
  const err = vals.length < 8 ? 'Enter at least 8 years of annual maximum rainfall (more than 20 is better).' : null;
  const Ts = [2, 5, 10, 25, 50, 100];
  const est = err ? [] : Ts.map((T) => ({ T, ...gumbel(vals, T) }));
  const alert = num(s.alert);
  // return period of the alert threshold: invert Gumbel
  const g = err ? null : gumbel(vals, 2);
  const alpha = g ? (Math.sqrt(6) * g.sd) / Math.PI : 0, u = g ? g.mean - 0.5772 * alpha : 0;
  const pExceed = g ? 1 - Math.exp(-Math.exp(-(alert - u) / alpha)) : 0;

  const W = 680, H = 300, x0 = 60, y0 = 250;
  const lx = (T: number) => x0 + ((Math.log(Math.log(T / (T - 1))) * -1 + 1.5) / 6.3) * 560;
  const maxV = Math.max(...vals, ...(est.map((e) => e.value)), 1) * 1.1;
  const ly = (v: number) => y0 - (v / maxV) * 210;
  const sorted = [...vals].sort((a, b) => b - a);
  return (
    <ToolPage id="rain-frequency" onReset={reset}
      intro="Turn a record of annual maximum daily rainfall (from PMD or an irrigation gauge) into design storms: the 2, 5, 10, 25, 50 and 100-year rainfall by the Gumbel method, and how often a chosen alert level is crossed. Paste year and value pairs from Excel."
      inputs={<>
        <SeriesInput label="Annual maximum daily rainfall (year, mm)" value={s.data} onChange={(v) => set({ ...s, data: v })} rows={12} help={`${vals.length} values read. Sample values are illustrative.`} />
        <NumberField label="Alert level" unit="mm/day" value={s.alert} onChange={(v) => set({ ...s, alert: v })} />
      </>}
      result={<>
        {!err && (
          <Figure title="Frequency curve" note="Gumbel paper: return period on a reduced-variate axis" w={W} h={H} label="Gumbel frequency plot of annual maximum rainfall">
            <line x1={x0} y1={y0} x2={W - 20} y2={y0} stroke={INK} /><line x1={x0} y1={y0} x2={x0} y2={30} stroke={INK} />
            {Ts.map((T) => <g key={T}><line x1={lx(T)} y1={y0} x2={lx(T)} y2={y0 + 5} stroke={INK} /><text x={lx(T)} y={y0 + 18} textAnchor="middle" style={lbl}>{T} yr</text></g>)}
            {[0.25, 0.5, 0.75, 1].map((f) => <text key={f} x={x0 - 6} y={ly(maxV * f) + 4} textAnchor="end" style={lbl}>{fmt(maxV * f, 0)}</text>)}
            <polyline points={est.map((e) => `${lx(e.T)},${ly(e.value)}`).join(' ')} fill="none" stroke={MUSTARD} strokeWidth={2} />
            {sorted.map((v, i) => { const T = (sorted.length + 1) / (i + 1); return T > 1.01 ? <circle key={i} cx={lx(T)} cy={ly(v)} r={3} fill="#fff" stroke={INK} /> : null; })}
            <line x1={x0} y1={ly(alert)} x2={W - 20} y2={ly(alert)} stroke={MUTED} strokeDasharray="4 4" />
            <text x={W - 22} y={ly(alert) - 6} textAnchor="end" style={lbl}>alert {alert} mm</text>
            <text x={x0 + 4} y={24} style={lblInk}>mm/day</text>
          </Figure>
        )}
        <ResultCard title="Design rainfall" fileName="fpro-rain-frequency" error={err}
          inputs={[{ label: 'Years of record', value: vals.length }, { label: 'Alert level', value: `${s.alert} mm/day` }]}
          results={g ? [
            ...est.map((e) => ({ label: `${e.T}-year rainfall`, value: e.value, unit: 'mm/day', digits: 0, primary: e.T === 10 || e.T === 100 })),
            { label: 'Chance the alert level is crossed in a year', value: pExceed * 100, unit: '%', digits: 1, primary: true, note: `About once in ${fmt(1 / Math.max(pExceed, 1e-6), 1)} years` },
            { label: 'Mean / standard deviation', value: `${fmt(g.mean, 1)} / ${fmt(g.sd, 1)}`, unit: 'mm' },
          ] : []}
          method="Gumbel extreme value type I, method of moments; Weibull plotting positions"
          formula={['x_T = mean + K_T x sd', 'K_T = -(√6/π) (0.5772 + ln ln (T / (T - 1)))', 'plotting position T = (n + 1) / rank']}
          sources={[formulaSource('Gumbel (1941) extreme value analysis, Chow, Applied Hydrology (1988)')]}
          assumptions={['Use one maximum per year from a consistent gauge.', 'Short records (under 20 years) give uncertain 50 and 100-year values.', 'Daily totals understate short, intense storms; use intensity-duration data for drain sizing.']}
        />
      </>}
    />
  );
}
