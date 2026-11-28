import type { SourceRef } from '../data/types';

/**
 * Source line. The coloured square says what kind of source it is; the text says which one.
 * Library: green · Standard formula: blue · Typical value, verify: mustard · Not in library: red.
 */
const KIND = {
  library: { dot: 'bg-[#2f7d4f]', label: 'Library' },
  formula: { dot: 'bg-[#3d5f91]', label: 'Standard formula' },
  typical: { dot: 'bg-gold-500', label: 'Typical value, verify' },
  missing: { dot: 'bg-signal', label: 'Not in library' },
} as const;

export function SourceBadge({ source, compact = false }: { source: SourceRef; compact?: boolean }) {
  const k = KIND[source.kind];
  return (
    <span className="inline-flex max-w-full items-baseline gap-2 text-xs leading-5" title={source.quote ? `“${source.quote}”` : undefined}>
      <span aria-hidden className={`relative top-[-1px] inline-block h-1.5 w-1.5 shrink-0 rounded-[1px] ${k.dot}`} />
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
