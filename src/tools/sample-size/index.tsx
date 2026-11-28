import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { yamane, cochran, zFor } from '../../calc/stats';
import { num } from '../../lib/format';

export default function SampleSize() {
  const [s, set, reset] = usePersisted('sample-size', { N: '10000', e: '5', conf: '0.95', p: '50' });
  const err = validateNumber(s.N, { min: 1, allowEmpty: true }) || validateNumber(s.e, { min: 0.1, max: 50 }) || validateNumber(s.p, { min: 0, max: 100 });
  let out: { y: number | null; c: ReturnType<typeof cochran> } | null = null;
  let error = err;
  if (!error) {
    try {
      const e = num(s.e) / 100;
      const N = s.N.trim() ? num(s.N) : null;
      out = { y: N ? yamane(N, e) : null, c: cochran(zFor(Number(s.conf)), num(s.p) / 100, e, N) };
    } catch (x) { error = (x as Error).message; }
  }
  return (
    <ToolPage id="sample-size" onReset={reset}
      intro="How many households or people to survey. Yamane needs the population size; Cochran works for any population, with an optional finite population correction."
      inputs={<>
        <NumberField label="Population size N" unit="units" allowEmpty value={s.N} onChange={(v) => set({ ...s, N: v })} help="Households, people or plots in the study area. Leave empty for a very large population." />
        <FieldGroup title="Precision">
          <NumberField label="Margin of error e" unit="%" value={s.e} onChange={(v) => set({ ...s, e: v })} />
          <SelectField label="Confidence level" value={s.conf} onChange={(v) => set({ ...s, conf: v })} options={[['0.9', '90%'], ['0.95', '95%'], ['0.98', '98%'], ['0.99', '99%']].map(([value, label]) => ({ value, label }))} />
          <NumberField label="Expected proportion p" unit="%" value={s.p} onChange={(v) => set({ ...s, p: v })} help="Use 50% if unknown (largest sample)." />
        </FieldGroup>
      </>}
      result={<ResultCard title="Sample size" fileName="fpro-sample-size" error={error}
        inputs={[{ label: 'Population N', value: s.N || 'very large' }, { label: 'Margin of error', value: `${s.e}%` }, { label: 'Confidence', value: `${Number(s.conf) * 100}%` }, { label: 'Proportion p', value: `${s.p}%` }]}
        results={out ? [
          { label: 'Yamane sample', value: out.y ?? 'Needs N', unit: out.y ? 'respondents' : '', primary: true, digits: 0 },
          { label: 'Cochran with correction', value: out.c.nAdjustedRounded ?? 'Needs N', unit: out.c.nAdjustedRounded ? 'respondents' : '', primary: true, digits: 0 },
          { label: 'Cochran (infinite population)', value: out.c.n0Rounded, unit: 'respondents', primary: true, digits: 0 },
          { label: 'Cochran n0 (unrounded)', value: out.c.n0, digits: 2 },
          { label: 'z value', value: zFor(Number(s.conf)), digits: 4 },
        ] : []}
        method="Yamane (1967) and Cochran (1977) sample size formulas"
        formula={['Yamane: n = N / (1 + N e²)', 'Cochran: n0 = z² p (1 - p) / e²', 'Finite population correction: n = n0 / (1 + (n0 - 1) / N)', 'Results rounded up to whole respondents']}
        sources={[formulaSource('Yamane (1967)'), formulaSource('Cochran (1977) with finite population correction')]}
        assumptions={['Simple random sampling.', 'Yamane assumes 95% confidence and p = 0.5 by design.', 'Add extra for expected non-response (e.g. divide by response rate).']}
      />}
    />
  );
}
