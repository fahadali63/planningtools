import rulesJson from './rules.json';
import standardsJson from './standards.json';
import type { Rule, Standard } from './types';

export const RULES = rulesJson as unknown as Rule[];
export const STANDARDS = standardsJson as unknown as Standard[];
export const ALL_ENTRIES: (Rule | Standard)[] = [...RULES, ...STANDARDS];

export const ruleById = (id: string) => ALL_ENTRIES.find((r) => r.id === id);
export const standardsByCategory = (cat: string) => STANDARDS.filter((s) => s.category === cat);
export const standardByTopic = (topic: string) => STANDARDS.find((s) => s.topic === topic);

export const AUTHORITIES = [...new Set(ALL_ENTRIES.map((r) => r.authority))].sort();
export const TOPICS = [...new Set(ALL_ENTRIES.map((r) => r.topic))].sort();
export const DOCUMENTS = [...new Set(ALL_ENTRIES.map((r) => r.document))].sort();

/** Formats any rule value as readable text. */
export function valueText(v: unknown): string {
  if (v === null || v === undefined) return '-';
  if (typeof v === 'number' || typeof v === 'string') return String(v);
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? objText(x as Record<string, unknown>) : String(x))).join('; ');
  if (typeof v === 'object') return objText(v as Record<string, unknown>);
  return String(v);
}
function objText(o: Record<string, unknown>): string {
  return Object.entries(o)
    .filter(([, x]) => x !== null && x !== undefined)
    .map(([k, x]) => `${k.replace(/_/g, ' ')}: ${typeof x === 'object' ? valueText(x) : x}`)
    .join(', ');
}
