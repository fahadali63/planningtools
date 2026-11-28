import { ToolPage } from '../../components/ToolPage';
import { NumberField, TextField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { SeriesInput } from '../../components/SeriesInput';
import { Figure, lbl, lblInk, MUSTARD, FAINT, INK } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { parseNumbers, mean, sd, cronbachAlpha, rii } from '../../calc/stats2';
import { fmt, num } from '../../lib/format';

const SAMPLE = ['4 5 3 4 2', '5 4 4 5 3', '3 3 2 4 2', '4 5 4 4 3', '5 5 5 4 4', '2 3 2 3 1', '4 4 3 5 3', '5 4 4 4 2', '3 4 3 3 2', '4 5 4 5 3'].join('\n');

export default function SurveyAnalyzer() {
  const [s, set, reset] = usePersisted('survey-analyzer', { data: SAMPLE, items: 'Security, Parking, Maintenance, Open space, Affordability', scale: '5' });
  const rows = parseNumbers(s.data);
  const k = rows.length ? Math.min(...rows.map((r) => r.length)) : 0;
  const A = num(s.scale);
  const names = s.items.split(',').map((x) => x.trim()).filter(Boolean);
  const err = rows.length < 3 || k < 1 ? 'Paste at least 3 respondents (one row each, one column per question).' : rows.some((r) => r.some((x) => x < 0 || x > A)) ? `Scores must be between 0 and ${A}.` : null;
  const items = err ? [] : Array.from({ length: k }, (_, j) => { const col = rows.map((r) => r[j]); return { name: names[j] ?? `Q${j + 1}`, mean: mean(col), sd: sd(col), rii: rii(col, A), dist: Array.from({ length: A + 1 }, (_, v) => col.filter((x) => x === v).length) }; });
  const ranked = [...items].sort((a, b) => b.rii - a.rii);
  const alpha = err ? NaN : cronbachAlpha(rows);
  const W = 680, rowH = 30, H = 50 + k * rowH;
  return (
    <ToolPage id="survey-analyzer" onReset={reset}
      intro="Analyse Likert-scale survey answers (for example 1 to 5 satisfaction scores): mean, spread, relative importance index (RII) ranking and Cronbach's alpha for reliability, with a stacked distribution chart. Paste the answers from Excel, one respondent per row."
      inputs={<>
        <TextField label="Question names (comma separated)" value={s.items} onChange={(v) => set({ ...s, items: v })} />
        <NumberField label="Highest score on the scale" unit="points" value={s.scale} onChange={(v) => set({ ...s, scale: v })} min={2} />
        <SeriesInput label="Answers (rows = respondents, columns = questions)" value={s.data} onChange={(v) => set({ ...s, data: v })} rows={12} help={`${rows.length} respondents, ${k} questions read. Sample answers are illustrative.`} />
      </>}
      result={<>
        {!err && (
          <Figure title="Answer distribution" note="darker = higher score" w={W} h={H} label="Stacked bars of answers per question">
            {items.map((it, i) => {
              let x = 170;
              return (
                <g key={it.name} transform={`translate(0,${30 + i * rowH})`}>
                  <text x={160} y={14} textAnchor="end" style={lbl}>{it.name.slice(0, 22)}</text>
                  {it.dist.map((n, v) => { const w = (n / rows.length) * 400; const el = <rect key={v} x={x} y={2} width={w} height={18} fill={v === A ? MUSTARD : `rgba(11,11,12,${0.06 + (v / A) * 0.5})`} stroke="#fff" strokeWidth={0.5} />; x += w; return el; })}
                  <text x={580} y={15} style={lblInk}>{fmt(it.mean, 2)}</text><text x={620} y={15} style={lbl}>RII {fmt(it.rii, 2)}</text>
                </g>
              );
            })}
            <line x1={170} y1={22} x2={170} y2={H - 6} stroke={INK} strokeWidth={0.5} />
            <rect x={170} y={8} width={10} height={8} fill={FAINT} /><text x={184} y={15} style={lbl}>low</text><rect x={220} y={8} width={10} height={8} fill={MUSTARD} /><text x={234} y={15} style={lbl}>top score</text>
          </Figure>
        )}
        <ResultCard title="Survey analysis" fileName="fpro-survey" error={err}
          inputs={[{ label: 'Respondents', value: rows.length }, { label: 'Questions', value: k }, { label: 'Scale', value: `0-${A}` }]}
          results={err ? [] : [
            { label: "Cronbach's alpha", value: alpha, digits: 2, primary: true, tone: alpha >= 0.7 ? 'good' : 'bad', note: alpha >= 0.9 ? 'Excellent' : alpha >= 0.8 ? 'Good' : alpha >= 0.7 ? 'Acceptable' : 'Low reliability' },
            { label: 'Top-ranked by RII', value: ranked[0]?.name, primary: true },
            ...ranked.map((it, i) => ({ label: `${i + 1}. ${it.name}`, value: it.rii, unit: `RII · mean ${fmt(it.mean, 2)} · sd ${fmt(it.sd, 2)}`, digits: 3 })),
          ]}
          extraSheets={err ? undefined : [{ name: 'Items', rows: [['Question', 'Mean', 'SD', 'RII', ...Array.from({ length: A + 1 }, (_, v) => `n=${v}`)], ...items.map((it) => [it.name, it.mean, it.sd, it.rii, ...it.dist])] }]}
          method="Descriptive statistics, Relative Importance Index and Cronbach's alpha"
          formula={['RII = sum(scores) / (highest score x respondents)', 'alpha = k / (k - 1) x (1 - sum(item variances) / variance(total score))']}
          sources={[formulaSource("Cronbach (1951); RII (Kometa et al. 1994)")]}
          assumptions={['Likert answers are ordinal; means are a common simplification.', 'Reverse-score negatively worded questions before pasting.', 'Alpha above 0.7 is the usual threshold for acceptable reliability.']}
        />
      </>}
    />
  );
}
