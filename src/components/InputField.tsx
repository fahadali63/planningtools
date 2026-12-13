import { useId, type ReactNode } from 'react';
import type { SourceRef } from '../data/types';
import { SourceBadge } from './SourceBadge';
import { num } from '../lib/format';

export interface NumberFieldProps {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  unit?: string;
  min?: number;
  max?: number;
  step?: number | 'any';
  help?: ReactNode;
  source?: SourceRef;
  /** Value is a regulation that is not in the library: show the "Not in library" prompt. */
  notInLibrary?: boolean;
  allowEmpty?: boolean;
  className?: string;
}

/** Validates a numeric text value. Returns an error message or null. */
export function validateNumber(v: string | number, opts: { min?: number; max?: number; allowEmpty?: boolean; label?: string }): string | null {
  const s = String(v ?? '').trim();
  if (s === '') return opts.allowEmpty ? null : 'Enter a value';
  const n = num(s);
  if (!Number.isFinite(n)) return 'Enter a number';
  if (opts.min !== undefined && n < opts.min) return opts.min === 0 ? 'Cannot be negative' : `At least ${opts.min}`;
  if (opts.max !== undefined && n > opts.max) return `At most ${opts.max}`;
  return null;
}

const LABEL = 'text-[13px] leading-5 text-navy-900';
const FIELD = 'h-10 w-full rounded-xl border bg-white px-3 text-sm text-navy-950 outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-slate-400 focus:border-navy-950/40 focus:shadow-[0_0_0_3px_rgba(110,110,118,0.35)]';

export function NumberField({ label, value, onChange, unit, min = 0, max, step = 'any', help, source, notInLibrary, allowEmpty, className = '' }: NumberFieldProps) {
  const id = useId();
  const err = validateNumber(value, { min, max, allowEmpty: allowEmpty || notInLibrary });
  const empty = String(value ?? '').trim() === '';
  const describedBy = [err ? `${id}-err` : '', help ? `${id}-help` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="relative">
        <input
          id={id}
          inputMode="decimal"
          type="text"
          value={value}
          placeholder={notInLibrary ? 'Not in library: enter value' : undefined}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!err}
          aria-describedby={describedBy}
          data-step={step}
          className={`${FIELD} num ${unit ? 'pr-16' : ''} ${err ? 'border-[#b3261e]/50' : notInLibrary && empty ? 'border-dashed border-[#b3261e]/40 bg-[#b3261e]/[0.02]' : 'border-navy-950/[0.14]'}`}
        />
        {unit ? <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center font-mono text-[11px] text-slate-500">{unit}</span> : null}
      </div>
      {err && !(notInLibrary && empty) ? <span id={`${id}-err`} className="text-xs text-[#b3261e]">{err}</span> : null}
      {notInLibrary ? <SourceBadge source={{ kind: 'missing', text: 'enter the value' }} /> : source ? <SourceBadge source={source} /> : null}
      {help ? <span id={`${id}-help`} className="text-xs leading-5 text-slate-500">{help}</span> : null}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options, help, className = '' }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; help?: ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={`${FIELD} border-navy-950/[0.14] pr-8`}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {help ? <span className="text-xs leading-5 text-slate-500">{help}</span> : null}
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, list, className = '' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; /** Suggestions shown while typing. */ list?: string[]; className?: string }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <input id={id} value={value} placeholder={placeholder} list={list ? `${id}-list` : undefined} onChange={(e) => onChange(e.target.value)} className={`${FIELD} border-navy-950/[0.14]`} />
      {list && <datalist id={`${id}-list`}>{list.map((o) => <option key={o} value={o} />)}</datalist>}
    </div>
  );
}

/** Compact numeric input for tables. */
export function CellInput({ value, onChange, min = 0, className = '', ariaLabel }: { value: string | number; onChange: (v: string) => void; min?: number; className?: string; ariaLabel: string }) {
  const err = validateNumber(value, { min, allowEmpty: true });
  return (
    <input
      aria-label={ariaLabel}
      aria-invalid={!!err}
      inputMode="decimal"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`num h-8 w-full min-w-16 rounded-lg border bg-white px-2 text-sm outline-none transition-[border-color,box-shadow] duration-150 focus:border-navy-950/40 focus:shadow-[0_0_0_3px_rgba(110,110,118,0.35)] ${err ? 'border-[#b3261e]/50' : 'border-navy-950/[0.14]'} ${className}`}
    />
  );
}

/** True when every value is a valid number within limits. */
export function allValid(...checks: (string | null)[]): boolean {
  return checks.every((c) => c === null);
}

/** Two or three short choices side by side. */
export function Segmented<T extends string>({ label, value, onChange, options, className = '' }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`flex rounded-[12px] bg-slate-100 p-1 ${className}`}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`h-9 flex-1 whitespace-nowrap rounded-[9px] px-3 text-[13px] transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] ${value === o.value ? 'bg-white font-medium text-navy-950 shadow-[0_1px_2px_rgba(28,28,30,0.1)]' : 'text-slate-600 hover:text-navy-950'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
