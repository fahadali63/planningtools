// Factory for straightforward calculators: a list of number/select fields, a compute function, a result card and an optional drawing.
import type { ReactNode } from 'react';
import { ToolPage, FieldGroup } from './ToolPage';
import { NumberField, SelectField, validateNumber } from './InputField';
import { ResultCard, type ResultItem } from './ResultCard';
import type { SourceRef } from '../data/types';
import { usePersisted } from '../lib/storage';
import { useSettings } from '../store/settings';
import { DEFAULT_GROUPS } from '../store/settings';

export interface CalcField {
  key: string;
  label: string;
  unit?: string;
  value?: string;
  /** id in defaults.json: the field starts at that typical value and is labelled as one. */
  typical?: string;
  min?: number;
  max?: number;
  help?: string;
  options?: { value: string; label: string }[];
  group?: string;
  allowNegative?: boolean;
  /** May be left empty (e.g. a "Not in library: enter value" field). */
  optional?: boolean;
}

export interface CalcOut {
  results: ResultItem[];
  figure?: ReactNode;
  sources: SourceRef[];
  method: string;
  formula: string[];
  assumptions: string[];
  error?: string | null;
  below?: ReactNode;
}

const FACT: Record<string, number> = Object.fromEntries(DEFAULT_GROUPS.flatMap((g) => g.items.map((i) => [i.id, Array.isArray(i.value) ? i.value[0] : i.value])));

export function makeCalc(cfg: { id: string; intro: ReactNode; title: string; fields: CalcField[]; compute: (v: Record<string, number>, raw: Record<string, string>) => CalcOut }) {
  return function Calc() {
    const overrides = useSettings((s) => s.overrides);
    const init = Object.fromEntries(cfg.fields.map((f) => [f.key, f.value ?? (f.options ? f.options[0].value : f.typical ? String((overrides[f.typical] as number) ?? FACT[f.typical]) : '')]));
    const [s, set, reset] = usePersisted<Record<string, string>>(cfg.id, init);
    const err = cfg.fields.filter((f) => !f.options).map((f) => validateNumber(s[f.key] ?? '', { min: f.allowNegative ? -Infinity : f.min ?? 0, max: f.max, label: f.label, allowEmpty: f.optional })).find(Boolean) ?? null;
    const v = Object.fromEntries(cfg.fields.map((f) => [f.key, f.options ? NaN : Number(s[f.key])]));
    let out: CalcOut | null = null;
    let error = err;
    if (!err) { try { out = cfg.compute(v, s); error = out.error ?? null; } catch (e) { error = (e as Error).message; } }
    const groups = [...new Set(cfg.fields.map((f) => f.group ?? ''))];
    const field = (f: CalcField) => f.options
      ? <SelectField key={f.key} label={f.label} value={s[f.key] ?? f.options[0].value} onChange={(x) => set({ ...s, [f.key]: x })} options={f.options} help={f.help} />
      : <NumberField key={f.key} label={f.label} unit={f.unit} value={s[f.key] ?? ''} onChange={(x) => set({ ...s, [f.key]: x })} min={f.allowNegative ? -1e12 : f.min ?? 0} allowEmpty={f.optional} notInLibrary={f.optional && !s[f.key]} help={f.typical ? <>{f.help ? `${f.help}. ` : ''}<span className="text-gold-700">Typical value, verify</span></> : f.help} />;
    return (
      <ToolPage id={cfg.id} onReset={reset} intro={cfg.intro}
        inputs={<>{groups.map((g) => g ? <FieldGroup key={g} title={g}>{cfg.fields.filter((f) => f.group === g).map(field)}</FieldGroup> : <div key="_" className="space-y-4">{cfg.fields.filter((f) => !f.group).map(field)}</div>)}</>}
        result={<>
          {out?.figure}
          <ResultCard title={cfg.title} fileName={`fpro-${cfg.id}`} error={error}
            inputs={cfg.fields.map((f) => ({ label: f.label, value: f.options ? f.options.find((o) => o.value === s[f.key])?.label ?? s[f.key] : `${s[f.key]}${f.unit ? ' ' + f.unit : ''}` }))}
            results={out?.results ?? []} method={out?.method ?? ''} formula={out?.formula ?? []} sources={out?.sources ?? []} assumptions={out?.assumptions ?? []} />
          {out?.below}
        </>}
      />
    );
  };
}
