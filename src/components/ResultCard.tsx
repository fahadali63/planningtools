import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Download, Info, RotateCcw } from 'lucide-react';
import type { SourceRef } from '../data/types';
import { SourceBadge } from './SourceBadge';
import { Accordion } from './Accordion';
import { ExportBar } from './ExportBar';
import { fmt } from '../lib/format';
import { useSettings, type LengthUnit } from '../store/settings';
import type { Sheet, Cell } from '../lib/export';

export const ADVISORY = 'Advisory. Planning-level estimate. Confirm with the relevant authority.';

export interface ResultItem {
  label: string;
  value: number | string | null | undefined;
  unit?: string;
  /** 'length' values are given in ft, 'area' in sq ft; the unit toggle converts them. */
  dim?: 'length' | 'area';
  digits?: number;
  primary?: boolean;
  tone?: 'good' | 'bad' | 'neutral';
  note?: string;
}

export interface InputItem { label: string; value: string | number }

function convert(item: ResultItem, unit: LengthUnit): { value: string; unit: string } {
  if (typeof item.value !== 'number') return { value: item.value ?? '-', unit: item.unit ?? '' };
  if (item.dim === 'length') return unit === 'm' ? { value: fmt(item.value * 0.3048, item.digits ?? 2), unit: 'm' } : { value: fmt(item.value, item.digits ?? 2), unit: 'ft' };
  if (item.dim === 'area') return unit === 'm' ? { value: fmt(item.value * 0.09290304, item.digits ?? 2), unit: 'sq m' } : { value: fmt(item.value, item.digits ?? 2), unit: 'sq ft' };
  return { value: fmt(item.value, item.digits ?? 2), unit: item.unit ?? '' };
}

/** Phone headline: the main figures in a dark card above the inputs, updating as you type. */
export function ResultSummary({ results, unit, error }: { results: ResultItem[]; unit: LengthUnit; error?: string | null }) {
  const [first, ...rest] = results;
  return (
    <section aria-live="polite" aria-label="Result" className="no-print rounded-[18px] bg-navy-950 p-5 text-paper">
      {error || !first ? (
        <p className="flex items-start gap-2.5 text-sm leading-6"><AlertCircle size={16} strokeWidth={1.5} className="mt-1 shrink-0 text-gold-400" />{error ?? 'Enter values to see the result.'}</p>
      ) : (
        <>
          <p className="text-[13px] text-paper/70">{first.label}</p>
          <p className="mt-1"><span key={convert(first, unit).value} className="num digits font-display text-[46px] font-medium leading-none tracking-[-0.02em]">{convert(first, unit).value}</span><span className="ml-1.5 font-mono text-xs text-paper/70">{convert(first, unit).unit}</span></p>
          <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-paper/10 pt-3">
            {rest.slice(0, 3).map((r, i) => {
              const c = convert(r, unit);
              return (
                <div key={r.label} className="min-w-0">
                  <dt className="text-xs text-paper/50">{r.label.replace(/^Area in (\w)/, (_, a: string) => a.toUpperCase())}</dt>
                  <dd className={`num mt-1 text-[19px] font-medium ${i === 0 ? 'text-gold-400' : ''}`}><span key={c.value} className="digits">{c.value}</span>{r.dim ? <span className="ml-1 text-sm">{c.unit}</span> : null}</dd>
                </div>
              );
            })}
          </dl>
        </>
      )}
    </section>
  );
}

const TONE = { good: 'text-[#2f7d4f]', bad: 'text-[#b3261e]', neutral: 'text-slate-500' };

const TONE_DARK = { good: 'text-[#8fd3a8]', bad: 'text-[#ffb4ab]', neutral: 'text-white/65' };

export function ResultCard({
  title = 'Result', results, inputs, method, formula, sources, assumptions, children, fileName, extraSheets, error, empty, phone,
}: {
  title?: string;
  results: ResultItem[];
  inputs: InputItem[];
  method: string;
  formula: string[];
  sources: SourceRef[];
  assumptions: string[];
  children?: ReactNode;
  fileName: string;
  extraSheets?: Sheet[];
  error?: string | null;
  empty?: string | null;
  /** Compact phone layout: the headline figures live in ResultSummary; export and reset sit at the bottom. */
  phone?: { unit: LengthUnit; note: string; onReset: () => void };
}) {
  const globalUnit = useSettings((s) => s.lengthUnit);
  const [cardUnit, setUnit] = useState<LengthUnit>(globalUnit);
  const unit = phone ? phone.unit : cardUnit;
  const [exporting, setExporting] = useState(false);
  const hasDims = results.some((r) => r.dim);
  const primary = results.filter((r) => r.primary);
  const secondary = results.filter((r) => !r.primary);

  const text = () => {
    const lines = [`FPro · ${title}`, '', 'Inputs', ...inputs.map((i) => `  ${i.label}: ${i.value}`), '', 'Results'];
    for (const r of results) { const c = convert(r, unit); lines.push(`  ${r.label}: ${c.value} ${c.unit}`.trimEnd()); }
    lines.push('', `Method: ${method}`, ...formula.map((f) => `  ${f}`), '', 'Sources', ...sources.map((s) => `  [${s.kind}] ${s.text}${s.quote ? ` “${s.quote}”` : ''}`));
    lines.push('', 'Assumptions', ...assumptions.map((a) => `  ${a}`), '', ADVISORY);
    return lines.join('\n');
  };
  const sheets = (): Sheet[] => {
    const rows: Cell[][] = [[`FPro · ${title}`], [], ['Inputs'], ...inputs.map((i) => [i.label, i.value] as Cell[]), [], ['Results', 'Value', 'Unit']];
    for (const r of results) { const c = convert(r, unit); rows.push([r.label, c.value, c.unit]); }
    rows.push([], ['Method', method], ...formula.map((f) => ['', f] as Cell[]), [], ['Sources'], ...sources.map((s) => [s.kind, s.text, s.quote ?? ''] as Cell[]), [], ['Assumptions'], ...assumptions.map((a) => ['', a] as Cell[]), [], [ADVISORY]);
    return [{ name: 'Summary', rows }, ...(extraSheets ?? [])];
  };

  if (phone) {
    const heading = 'mb-1.5 mt-4 text-xs text-slate-500 first:mt-0';
    return (
      <>
        <section className="print-card rounded-2xl border border-white bg-white px-4 pb-2 pt-3">
          <h2 className="print-only text-sm font-medium">{title}</h2>
          {!error && !empty && children}
          {!error && !empty && (
            <dl className="print-only text-sm">{results.map((r) => { const c = convert(r, unit); return <div key={r.label} className="flex justify-between gap-3 py-1"><dt>{r.label}</dt><dd className="num">{c.value} {c.unit}</dd></div>; })}</dl>
          )}
          <p className="border-t border-navy-950/[0.07] py-3 text-xs leading-5 text-slate-600">{phone.note}</p>
          <Accordion title="Sources, method and assumptions">
            <p className={heading}>Sources</p>
            <ul className="space-y-1">{sources.map((s, i) => <li key={i}><SourceBadge source={s} />{s.quote ? <blockquote className="mt-1 border-l-2 border-gold-400 pl-3 text-[13px] text-navy-900">“{s.quote}”</blockquote> : null}</li>)}</ul>
            <p className={heading}>Method</p>
            <p className="text-navy-950">{method}</p>
            <ul className="font-mono text-xs leading-5">{formula.map((f, i) => <li key={i}>{f}</li>)}</ul>
            <p className={heading}>Assumptions</p>
            <ul className="list-disc pl-4">{assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul>
            <p className={heading}>Inputs used</p>
            <dl>{inputs.map((i, k) => <div key={`${i.label}-${k}`} className="flex justify-between gap-3 py-0.5"><dt>{i.label}</dt><dd className="num text-right text-navy-950">{i.value}</dd></div>)}</dl>
            {!error && !empty && <dl className="mt-3 border-t border-navy-950/[0.07] pt-2">{results.map((r) => { const c = convert(r, unit); return <div key={r.label} className="flex justify-between gap-3 py-0.5"><dt>{r.label}</dt><dd className="num text-right text-navy-950">{c.value} {c.unit}</dd></div>; })}</dl>}
          </Accordion>
        </section>
        <p className="mt-3 px-1 pb-24 text-xs leading-5 text-slate-500">{ADVISORY}</p>
        {createPortal(
          <div className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-navy-950/[0.08] bg-slate-50 px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]">
            {exporting && !error && !empty && <div className="mb-2 flex justify-center rounded-xl bg-white p-1 ring-1 ring-navy-950/[0.08]"><ExportBar fileName={fileName} getText={text} getSheets={sheets} /></div>}
            <div className="flex gap-2">
              <button type="button" disabled={!!error || !!empty} aria-expanded={exporting} onClick={() => setExporting((v) => !v)} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[11px] bg-navy-950 text-sm font-medium text-white transition-transform duration-150 active:scale-[0.97] disabled:opacity-50"><Download size={16} strokeWidth={1.75} /> Export result</button>
              <button type="button" onClick={phone.onReset} aria-label="Reset inputs" className="grid h-12 w-14 place-items-center rounded-[11px] bg-white text-navy-950 ring-1 ring-navy-950/[0.14] transition-transform duration-150 active:scale-[0.97]"><RotateCcw size={18} strokeWidth={1.5} /></button>
            </div>
          </div>,
          document.body,
        )}
      </>
    );
  }

  return (
    <section className="print-card rounded-2xl border border-white bg-white">
      <header className="flex flex-wrap items-center gap-3 border-b border-navy-950/[0.08] px-6 py-3">
        <h2 className="text-sm font-medium text-navy-950">{title}</h2>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {hasDims && !error && !empty && (
            <div className="no-print inline-flex h-8 items-center rounded-full bg-slate-100 p-0.5 text-xs" role="group" aria-label="Units">
              {(['ft', 'm'] as const).map((u) => (
                <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)}
                  className={`h-7 rounded-md px-2.5 transition-colors duration-150 ${unit === u ? 'bg-white text-navy-950 shadow-[0_1px_2px_rgba(11,11,12,0.08)]' : 'text-slate-500 hover:text-navy-950'}`}>{u === 'ft' ? 'Feet' : 'Metres'}</button>
              ))}
            </div>
          )}
          {!error && !empty && <ExportBar fileName={fileName} getText={text} getSheets={sheets} />}
        </div>
      </header>

      <div className="px-6 pb-5 pt-6">
        {error ? (
          <p className="flex items-start gap-2.5 text-sm text-[#b3261e]"><AlertCircle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" />{error}</p>
        ) : empty ? (
          <p className="flex items-start gap-2.5 text-sm leading-6 text-slate-600"><Info size={16} strokeWidth={1.5} className="mt-1 shrink-0 text-slate-400" />{empty}</p>
        ) : (
          <div className="space-y-8">
            {primary.length > 0 && (
              <dl className="result-lead grid grid-cols-2 gap-x-8 gap-y-6 rounded-[20px] bg-navy-950 p-6 text-white xl:grid-cols-3">
                {primary.map((r, i) => {
                  const c = convert(r, unit);
                  const long = c.value.length > 14;
                  return (
                    <div key={`${r.label}-${i}`} className="min-w-0">
                      <dt className="text-[13px] leading-5 text-white/65">{r.label}</dt>
                      <dd className="mt-1.5">
                        <span className={`num font-medium tracking-[-0.01em] text-white ${long ? 'text-lg leading-6' : 'text-[26px] leading-none sm:text-[32px]'}`}>{c.value}</span>
                        {c.unit ? <>{' '}<span className="inline-block font-mono text-xs text-white/65">{c.unit}</span></> : null}
                      </dd>
                      {r.note ? <dd className={`mt-1.5 text-xs leading-5 ${r.tone ? TONE_DARK[r.tone] : 'text-white/65'}`}>{r.note}</dd> : r.tone && r.tone !== 'neutral' ? <dd className={`mt-1.5 text-xs ${TONE_DARK[r.tone]}`}>{r.tone === 'good' ? 'Within limit' : 'Outside limit'}</dd> : null}
                    </div>
                  );
                })}
              </dl>
            )}
            {secondary.length > 0 && (
              <dl className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
                {secondary.map((r, i) => {
                  const c = convert(r, unit);
                  return (
                    <div key={`${r.label}-${i}`} className="flex min-h-10 items-baseline justify-between gap-4 border-b border-navy-950/[0.06] py-2.5">
                      <dt className="text-[13px] leading-5 text-slate-600">{r.label}</dt>
                      <dd className="text-right">
                        <span className={`num text-sm ${r.tone === 'bad' ? 'text-[#b3261e]' : r.tone === 'good' ? 'text-[#2f7d4f]' : 'text-navy-950'}`}>{c.value}</span>
                        {c.unit ? <span className="ml-1 font-mono text-[11px] text-slate-500">{c.unit}</span> : null}
                        {r.note ? <span className="block text-[11px] leading-4 text-slate-500">{r.note}</span> : null}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}
            {children ? <div className="space-y-6">{children}</div> : null}
          </div>
        )}

        <div className="mt-8">
          <p className="mb-2 text-xs text-slate-500">Sources</p>
          <ul className="space-y-1">{sources.map((s, i) => <li key={i}><SourceBadge source={s} /></li>)}</ul>
        </div>

        <div className="mt-6">
          <Accordion title="How this is calculated">
            <p className="mb-2 text-navy-950">{method}</p>
            <ul className="space-y-1 font-mono text-xs leading-5 text-slate-600">{formula.map((f, i) => <li key={i}>{f}</li>)}</ul>
          </Accordion>
          <Accordion title="Source quotes" badge={<span className="font-mono text-[11px] text-slate-400">{sources.filter((s) => s.quote).length}</span>}>
            {sources.some((s) => s.quote) ? (
              <ul className="space-y-3">
                {sources.filter((s) => s.quote).map((s, i) => (
                  <li key={i}><SourceBadge source={s} /><blockquote className="mt-1 border-l-2 border-gold-400 pl-3 text-[13px] text-navy-900">“{s.quote}”</blockquote></li>
                ))}
              </ul>
            ) : <p>No quoted rule. This result uses standard formulas and the values you entered.</p>}
          </Accordion>
          <Accordion title="Assumptions">
            <ul className="list-disc space-y-1 pl-4 marker:text-slate-300">{assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul>
          </Accordion>
          <Accordion title="Inputs used">
            <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">{inputs.map((i, k) => <div key={`${i.label}-${k}`} className="flex justify-between gap-3 border-b border-navy-950/[0.05] py-1.5"><dt className="text-slate-500">{i.label}</dt><dd className="num text-right text-navy-950">{i.value}</dd></div>)}</dl>
          </Accordion>
        </div>

        <p className="mt-2 border-t border-navy-950/[0.08] pt-4 text-xs leading-5 text-slate-500">{ADVISORY}</p>
      </div>
    </section>
  );
}
