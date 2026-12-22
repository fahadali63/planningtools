import { useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Info } from 'lucide-react';
import type { SourceRef } from '../data/types';
import { SourceBadge } from './SourceBadge';
import { Accordion } from './Accordion';
import { ExportBar } from './ExportBar';
import { ToolContext } from './ToolPage';
import { StatusBadge } from './ui';
import { sourceRef } from './SourceBadge';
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

const TONE = { good: 'text-good', bad: 'text-bad', neutral: '' };
const Tone = ({ tone }: { tone?: ResultItem['tone'] }) => (tone === 'good' ? <StatusBadge kind="pass" /> : tone === 'bad' ? <StatusBadge kind="fail" /> : null);

/** Every result: figures, formula, sources, assumptions, the inputs used and the advisory line. Copy, Excel, print and "Add to report" sit in the page header. */
export function ResultCard({
  title = 'Result', results, inputs, method, formula, sources, assumptions, children, fileName, extraSheets, error, empty,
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
}) {
  const slots = useContext(ToolContext);
  useLayoutEffect(() => { slots?.register(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const unit = useSettings((s) => s.lengthUnit);
  const setUnit = useSettings((s) => s.setLengthUnit);
  const split = !!slots?.split;
  const hasDims = results.some((r) => r.dim);
  const shown = !error && !empty && results.length > 0;
  const lead = results.find((r) => r.primary) ?? results[0];
  const others = results.filter((r) => r !== lead);
  const rows = others.filter((r) => r.primary), rest = others.filter((r) => !r.primary);
  const cited = sources.filter((s) => s.kind === 'library');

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

  const units = hasDims && shown && (
    <span className="no-print inline-flex h-8 items-center rounded-full bg-slate-100 p-0.5 text-xs font-semibold" role="group" aria-label="Units">
      {(['ft', 'm'] as const).map((u) => <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)} className={`h-7 rounded-full px-3 transition-colors duration-150 ${unit === u ? 'bg-navy-950 text-white' : 'text-slate-600 hover:text-navy-950'}`}>{u === 'ft' ? 'Feet' : 'Metres'}</button>)}
    </span>
  );
  const big = lead && convert(lead, unit);
  const figures = (
    <>
      <div className="flex min-h-8 items-center justify-between gap-3"><p className="eyebrow text-slate-500">Result</p>{units}</div>
      <section className="lead print-card rounded-[28px] p-6 text-[#fff]" aria-live="polite" aria-label={title}>
        {!shown || !big ? (
          <p className="flex items-start gap-3 text-[15px] leading-6">{error ? <AlertCircle size={18} strokeWidth={1.75} className="mt-[3px] shrink-0 text-coral" /> : <Info size={18} strokeWidth={1.75} className="mt-[3px] shrink-0 text-white/60" />}{error ?? empty ?? 'Enter values to see the result.'}</p>
        ) : (
          <>
            <div className="flex min-h-[26px] items-start justify-between gap-3"><p className="eyebrow pt-1.5 text-white/65">{lead.label}</p><Tone tone={lead.tone} /></div>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5"><span key={big.value} className={`num digits font-extrabold tracking-[-0.03em] ${big.value.length > 16 ? 'text-xl leading-7' : big.value.length > 9 ? 'text-[34px] leading-10' : 'text-[48px] leading-[52px]'}`}>{big.value}</span>{big.unit && <span className="text-[15px] text-white/65">{big.unit}</span>}</p>
            {lead.note && <p className="mt-2 text-sm leading-6 text-white/65">{lead.note}</p>}
          </>
        )}
        {shown && cited.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-white/12 pt-4">{cited.slice(0, 3).map((s, i) => { const r = sourceRef(s); return <li key={i} className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-white/65">{r.ref && <span className="ref ref-tag">{r.ref}</span>}{r.doc}</li>; })}</ul>
        )}
      </section>
      {shown && rows.length > 0 && (
        <dl className={split ? 'space-y-3' : 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3'}>
          {rows.map((r, i) => {
            const c = convert(r, unit);
            return (
              <div key={`${r.label}-${i}`} className="print-card flex min-h-[72px] items-center justify-between gap-4 rounded-[20px] border border-slate-200 bg-white px-4 py-3">
                <dt className="min-w-0 text-[15px] font-semibold leading-5">{r.label}{r.note && <span className={`mt-0.5 block text-xs font-normal leading-4 ${r.tone ? TONE[r.tone] : 'text-slate-600'}`}>{r.note}</span>}</dt>
                <dd className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-right max-w-[62%]"><span className={`num font-bold tracking-[-0.02em] ${c.value.length > 14 ? 'text-[15px] leading-5' : 'text-2xl leading-8'}`}>{c.value}{c.unit && <span className="ml-1.5 text-sm font-medium tracking-normal text-slate-600">{c.unit}</span>}</span><Tone tone={r.tone} /></dd>
              </div>
            );
          })}
        </dl>
      )}
      {shown && rest.length > 0 && (
        <dl className={`print-card rounded-[20px] border border-slate-200 bg-white px-4 py-1.5 ${split ? '' : 'gap-x-10 sm:grid sm:grid-cols-2 sm:px-6'}`}>
          {rest.map((r, i) => {
            const c = convert(r, unit);
            return (
              <div key={`${r.label}-${i}`} className="flex min-h-11 items-baseline justify-between gap-4 border-b border-slate-200 py-2.5 last:border-b-0">
                <dt className="text-sm leading-5 text-slate-600">{r.label}</dt>
                <dd className="text-right"><span className={`num text-[15px] font-semibold ${r.tone ? TONE[r.tone] : ''}`}>{c.value}</span>{c.unit ? <span className="ml-1.5 text-xs text-slate-600">{c.unit}</span> : null}{r.note ? <span className="block text-xs leading-4 text-slate-600">{r.note}</span> : null}</dd>
              </div>
            );
          })}
        </dl>
      )}
    </>
  );

  return (
    <div className="space-y-5">
      {shown && <ExportBar fileName={fileName} getText={text} getSheets={sheets} title={title} />}
      {split ? slots?.aside && createPortal(figures, slots.aside) : <div className="space-y-3">{figures}</div>}
      {children && !error && !empty ? (
        <section className="print-card rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7"><p className="eyebrow text-coral-text">{split ? 'Step 2' : 'In detail'}</p><h2 className="head-3 mb-5 mt-1.5">{title}</h2><div className="space-y-5">{children}</div></section>
      ) : null}
      <section className="print-card rounded-[28px] bg-slate-100 p-5 sm:p-7" aria-label="Formula and sources">
        <p className="eyebrow text-coral-text">How we worked it out</p><h2 className="head-3 mt-1.5">Formula and sources</h2>
        <p className="mb-4 mt-2 text-sm leading-6 text-slate-600">{method}</p>
        <ul className="space-y-2">{formula.map((f, i) => <li key={i} className="rounded-[14px] bg-white px-4 py-3 font-mono text-[13px] leading-5">{f}</li>)}</ul>
        <ul className="mt-4 space-y-1.5">{sources.map((s, i) => <li key={i}><SourceBadge source={s} />{s.quote ? <blockquote className="mb-2 ml-3.5 mt-1 border-l-2 border-coral pl-3 text-[13px] leading-5 text-slate-600">“{s.quote}”</blockquote> : null}</li>)}</ul>
        <div className="mt-4">
          <Accordion title="Assumptions" defaultOpen={assumptions.length <= 4}><ul className="list-disc space-y-1 pl-4 marker:text-slate-400">{assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul></Accordion>
          <Accordion title="Inputs used"><dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">{inputs.map((i, k) => <div key={`${i.label}-${k}`} className="flex justify-between gap-3 border-b border-slate-200 py-1.5"><dt>{i.label}</dt><dd className="num text-right text-navy-950">{i.value}</dd></div>)}</dl></Accordion>
        </div>
        <p className="border-t border-slate-200 pt-4 text-[13px] leading-5 text-slate-600">{ADVISORY}</p>
      </section>
    </div>
  );
}
