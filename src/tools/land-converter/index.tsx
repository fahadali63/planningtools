import { ToolPage } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { AREA_UNITS, convertAreaAll, type AreaUnit } from '../../calc/units';
import { num, fmt } from '../../lib/format';
import { RULES } from '../../data/library';
import { citeRule } from '../../data/types';

const marlaRule = RULES.find((r) => r.clause === '1.1 (Marlas)')!;
const kanalRule = RULES.find((r) => r.clause === '1.1 (Kanal)')!;

export default function LandConverter() {
  const marla = useSettings((s) => s.marlaSqft);
  const [s, set, reset] = usePersisted('land-converter', { value: '1', unit: 'kanal' as AreaUnit });
  const err = validateNumber(s.value, { min: 0 });
  const all = err ? null : convertAreaAll(num(s.value), s.unit, marla);

  return (
    <ToolPage
      id="land-converter"
      onReset={reset}
      intro={<>Convert land area between local and metric units. Marla size follows your setting (now <b>{marla} sq ft</b>); change it in Settings or with Ctrl + K.</>}
      inputs={<>
        <NumberField label="Area" value={s.value} onChange={(v) => set({ ...s, value: v })} />
        <SelectField label="From unit" value={s.unit} onChange={(u) => set({ ...s, unit: u })} options={AREA_UNITS.map((u) => ({ value: u.id, label: u.label }))} />
      </>}
      result={
        <ResultCard
          title="Converted area"
          fileName="fpro-land-units"
          error={err}
          inputs={[{ label: 'Area', value: `${s.value} ${s.unit}` }, { label: 'Marla size', value: `${marla} sq ft` }]}
          results={all ? AREA_UNITS.map((u, i) => ({ label: u.label, value: all[u.id], unit: u.short, digits: 4, primary: ['sqft', 'marla', 'kanal'].includes(u.id) && i >= 0 })) : []}
          method="Unit conversion through square feet"
          formula={[
            'value in sq ft = value x (sq ft per unit)',
            `1 marla = ${marla} sq ft; 1 kanal = 20 marla = ${fmt(marla * 20)} sq ft`,
            '1 acre = 43,560 sq ft; 1 sq yd = 9 sq ft; 1 ft = 0.3048 m exactly',
            '1 hectare = 10,000 sq m',
          ]}
          sources={[citeRule(marlaRule), citeRule(kanalRule), formulaSource('Exact unit definitions (international foot, acre, hectare)')]}
          assumptions={[
            `Marla is ${marla} sq ft (your setting). LDA defines 225 sq ft for Lahore and 272 sq ft for other Punjab districts; 250 and 272.25 are common local customs.`,
            'Kanal is always 20 marla.',
          ]}
        />
      }
    />
  );
}
