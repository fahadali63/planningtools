import type { SourceRef } from '../data/types';

/**
 * Source line. The dot says what kind of source it is; the text says which one.
 * Library: ink · Standard formula: grey · Typical value, verify: ring · Not in library: red.
 */
const KIND = {
  library: { dot: 'bg-navy-950', label: 'Library' },
  formula: { dot: 'bg-slate-400', label: 'Standard formula' },
  typical: { dot: 'bg-gold-500', label: 'Typical value, verify' },
  data: { dot: 'bg-coral', label: 'Public data' },
  missing: { dot: 'bg-signal', label: 'Not in library' },
} as const;

export function SourceBadge({ source, compact = false }: { source: SourceRef; compact?: boolean }) {
  const k = KIND[source.kind];
  return (
    <span className="inline-flex max-w-full items-baseline gap-2 text-[13px] leading-5" title={source.quote ? `“${source.quote}”` : undefined}>
      <span aria-hidden className={`relative top-[-1px] inline-block h-1.5 w-1.5 shrink-0 rounded-full ${k.dot}`} />
      <span className="min-w-0">
        <span className="font-medium text-navy-950">{k.label}</span>
        {source.text && !compact ? <span className="text-slate-600"> · {source.text}</span> : null}
      </span>
    </span>
  );
}

export const formulaSource = (method: string): SourceRef => ({ kind: 'formula', text: method });
export const dataSource = (what: string): SourceRef => ({ kind: 'data', text: what });
export const typicalSource = (what: string): SourceRef => ({ kind: 'typical', text: what });
export const missingSource = (what: string): SourceRef => ({ kind: 'missing', text: what });

/** Splits "Document, clause 2.2.3, p. 13" into the document and its short reference. */
export function sourceRef(s: SourceRef): { doc: string; ref: string } {
  const m = s.text.match(/^(.*?), clause (.+?)(?:, p\. (\S+))?$/);
  return m ? { doc: m[1], ref: `§ ${m[2]}${m[3] ? ` · p ${m[3]}` : ''}` } : { doc: s.text, ref: '' };
}
