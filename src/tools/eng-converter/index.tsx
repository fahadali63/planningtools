import { ToolPage } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { ENG_UNITS, convertEng } from '../../calc/construction';
import { num } from '../../lib/format';

export default function EngConverter() {
  const [s, set, reset] = usePersisted('eng-converter', { kind: 'flow', value: '1', from: 'cusec (ft³/s)' });
  const kind = ENG_UNITS[s.kind] ?? ENG_UNITS.flow;
  const from = kind.units[s.from] !== undefined ? s.from : Object.keys(kind.units)[0];
  const error = validateNumber(s.value, { min: s.kind === 'pressure' ? -1e9 : 0 });
  const units = Object.keys(kind.units);
  return (
    <ToolPage id="eng-converter" onReset={reset}
      intro="Convert flow, pressure, volume, speed, load and length between metric, imperial and US units."
      inputs={<>
        <SelectField label="Quantity" value={s.kind} onChange={(k) => set({ ...s, kind: k, from: Object.keys(ENG_UNITS[k].units)[0] })} options={Object.entries(ENG_UNITS).map(([k, v]) => ({ value: k, label: v.label }))} />
        <NumberField label="Value" value={s.value} min={s.kind === 'pressure' ? -1e9 : 0} onChange={(v) => set({ ...s, value: v })} />
        <SelectField label="From unit" value={from} onChange={(u) => set({ ...s, from: u })} options={units.map((u) => ({ value: u, label: u }))} />
      </>}
      result={<ResultCard title={`${kind.label} conversion`} fileName="fpro-eng-units" error={error}
        inputs={[{ label: 'Value', value: `${s.value} ${from}` }]}
        results={error ? [] : units.map((u, i) => ({ label: u, value: convertEng(s.kind, num(s.value), from, u), unit: u, primary: i < 3, digits: 6 }))}
        method="Unit conversion through an SI base unit"
        formula={['value in base = value x factor(from)', 'result = value in base / factor(to)', 'Base units: m³/s, kPa, m³, m/s, kN, m']}
        sources={[formulaSource('Exact and standard unit definitions (g = 9.80665 m/s²; US gallon 3.785411784 L; imperial gallon 4.54609 L)')]}
        assumptions={['Water head conversions use water at 4 °C (9.80665 kPa per m).', 'gpm and MGD are shown for both US and imperial gallons.']}
      />}
    />
  );
}
