export interface AppliesTo {
  plot_size_min_marla: number | null;
  plot_size_max_marla: number | null;
  plot_max_inclusive?: boolean;
  plot_min_exclusive?: boolean;
  road_width_ft: number | null;
  road_width_max_ft?: number | null;
  land_use: string | null;
  area_type: string | null;
  zone?: string;
  [k: string]: unknown;
}

export interface Rule {
  id: string;
  authority: string;
  document: string;
  source_file: string;
  clause: string;
  page: number | null;
  topic: string;
  applies_to: AppliesTo;
  rule_type: 'formula' | 'min' | 'max' | 'range' | 'table' | 'text';
  value: unknown;
  unit: string;
  plain_english: string;
  quote: string;
  conflict?: string;
  note?: string;
}

/** Standards share the rule shape plus a category used by tools. */
export interface Standard extends Rule {
  category: string;
}

export type SourceKind = 'library' | 'formula' | 'typical' | 'missing' | 'data';

export interface SourceRef {
  kind: SourceKind;
  text: string;
  quote?: string;
  ruleId?: string;
}

export function citeRule(r: Rule): SourceRef {
  return {
    kind: 'library',
    text: `${r.document}, clause ${r.clause}${r.page ? ', p. ' + r.page : ''}`,
    quote: r.quote,
    ruleId: r.id,
  };
}
