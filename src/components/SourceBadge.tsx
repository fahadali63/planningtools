import type { SourceRef } from '../data/types';

/**
 * Source line. The dot says what kind of source it is; the text says which one.
 * Library: ink · Standard formula: grey · Typical value, verify: ring · Not in library: red.
 */
const KIND = {
  library: { dot: 'bg-navy-950', label: 'Library' },
  formula: { dot: 'bg-gold-500', label: 'Standard formula' },
  typical: { dot: 'bg-white ring-1 ring-navy-950', label: 'Typical value, verify' },
  missing: { dot: 'bg-signal', label: 'Not in library' },
} as const;

export function SourceBadge({ source, compact = false }: { source: SourceRef; compact?: boolean }) {
  const k = KIND[source.kind];
  return (
    <span className="inline-flex max-w-full items-baseline gap-2 text-xs leading-5" title={source.quote ? `“${source.quote}”` : undefined}>
      <span aria-hidden className={`relative top-[-1px] inline-block h-1.5 w-1.5 shrink-0 rounded-full ${k.dot}`} />
      <span className="min-w-0">
        <span className="font-medium text-navy-950">{k.label}</span>
        {source.text && !compact ? <span className="text-slate-500"> · {source.text}</span> : null}
      </span>
    </span>
  );
}

export const formulaSource = (method: string): SourceRef => ({ kind: 'formula', text: method });
export const typicalSource = (what: string): SourceRef => ({ kind: 'typical', text: what });
export const missingSource = (what: string): SourceRef => ({ kind: 'missing', text: what });
