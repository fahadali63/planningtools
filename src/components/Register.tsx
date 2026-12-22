// Generic editable register (trackers, inventories, checklists, field forms).
// Rows persist in localStorage; status counts, totals and Excel export come for free.
import { Plus, Trash2 } from 'lucide-react';
import { usePersisted } from '../lib/storage';
import { ExportBar } from './ExportBar';
import { ADVISORY } from './ResultCard';
import { fmt } from '../lib/format';

export interface Column {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'select' | 'long';
  options?: string[];
  width?: number;
  sum?: boolean;
}
export type Row = Record<string, string>;

export function useRegister(storeKey: string, initial: Row[]) {
  return usePersisted<Row[]>(storeKey, initial);
}

export function RegisterTable({ columns, rows, setRows, fileName, title, statusKey, goodStatuses = [], badStatuses = [], derived }: {
  columns: Column[]; rows: Row[]; setRows: (r: Row[]) => void; fileName: string; title: string;
  statusKey?: string; goodStatuses?: string[]; badStatuses?: string[];
  /** Read-only computed columns shown after the editable ones. */
  derived?: { label: string; value: (r: Row) => string | number; tone?: (r: Row) => 'good' | 'bad' | undefined }[];
}) {
  const blank = () => Object.fromEntries(columns.map((c) => [c.key, c.type === 'select' ? c.options?.[0] ?? '' : ''])) as Row;
  const upd = (i: number, k: string, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const counts = statusKey ? Object.entries(rows.reduce<Record<string, number>>((a, r) => { a[r[statusKey] || '-'] = (a[r[statusKey] || '-'] ?? 0) + 1; return a; }, {})) : [];
  const sums = columns.filter((c) => c.sum).map((c) => ({ label: c.label, v: rows.reduce((s, r) => s + (Number(r[c.key]) || 0), 0) }));
  const sheet = () => [{ name: title.slice(0, 28), rows: [[...columns.map((c) => c.label), ...(derived ?? []).map((d) => d.label)], ...rows.map((r) => [...columns.map((c) => (c.type === 'number' ? Number(r[c.key]) || 0 : r[c.key] ?? '')), ...(derived ?? []).map((d) => d.value(r))])] }];
  const text = () => [title, ...rows.map((r) => columns.map((c) => `${c.label}: ${r[c.key] ?? ''}`).join(' | '))].join('\n');
  const tone = (s: string) => (goodStatuses.includes(s) ? 'text-good' : badStatuses.includes(s) ? 'text-bad' : 'text-slate-600');

  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-navy-950/[0.08] px-5 py-4">
        <h2 className="head-3">{title}</h2>
        <span className="font-mono text-xs text-slate-500">{rows.length} rows</span>
        {counts.map(([k, n]) => <span key={k} className={`inline-flex h-7 items-center gap-1.5 rounded-full bg-slate-100 px-3 text-xs font-semibold ${tone(k)}`}>{k} <span className="num font-mono font-normal">{n}</span></span>)}
        {sums.map((s) => <span key={s.label} className="font-mono text-xs text-navy-950">{s.label} {fmt(s.v, 0)}</span>)}
        <div className="ml-auto"><ExportBar title={title} fileName={fileName} getText={text} getSheets={sheet} /></div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              {columns.map((c) => <th key={c.key} className="px-3 py-2 font-normal" style={{ minWidth: c.width ?? (c.type === 'long' ? 220 : 120) }}>{c.label}</th>)}
              {derived?.map((d) => <th key={d.label} className="px-3 py-2 font-normal">{d.label}</th>)}
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-navy-950/[0.06] align-top">
                {columns.map((c) => (
                  <td key={c.key} className="px-2 py-1.5">
                    {c.type === 'select' ? (
                      <select aria-label={c.label} value={r[c.key] ?? ''} onChange={(e) => upd(i, c.key, e.target.value)} className={`h-9 w-full rounded-[10px] border border-transparent bg-slate-100 px-2.5 focus:border-navy-950 focus:bg-white text-sm ${c.key === statusKey ? tone(r[c.key]) : ''}`}>
                        {c.options?.map((o) => <option key={o}>{o}</option>)}
                      </select>
                    ) : c.type === 'long' ? (
                      <textarea aria-label={c.label} value={r[c.key] ?? ''} onChange={(e) => upd(i, c.key, e.target.value)} rows={2} className="w-full rounded-[10px] border border-transparent bg-slate-100 px-2.5 focus:border-navy-950 focus:bg-white py-1.5 text-sm" />
                    ) : (
                      <input aria-label={c.label} type={c.type === 'number' ? 'number' : c.type === 'date' ? 'date' : 'text'} value={r[c.key] ?? ''} onChange={(e) => upd(i, c.key, e.target.value)} className={`h-9 w-full rounded-[10px] border border-transparent bg-slate-100 px-2.5 focus:border-navy-950 focus:bg-white text-sm ${c.type === 'number' ? 'num text-right' : ''}`} />
                    )}
                  </td>
                ))}
                {derived?.map((d) => { const t = d.tone?.(r); return <td key={d.label} className={`num whitespace-nowrap px-3 py-2.5 ${t === 'good' ? 'text-good' : t === 'bad' ? 'text-bad' : 'text-navy-950'}`}>{d.value(r)}</td>; })}
                <td className="px-1 py-1.5">
                  <button type="button" aria-label="Remove row" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="grid h-9 w-9 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-bad"><Trash2 size={15} strokeWidth={1.5} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-4 border-t border-navy-950/[0.08] px-5 py-3">
        <button type="button" onClick={() => setRows([...rows, blank()])} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm text-navy-950 hover:bg-slate-100"><Plus size={15} strokeWidth={1.5} /> Add row</button>
        <span className="ml-auto text-xs text-slate-500">Saved in this browser only. {ADVISORY}</span>
      </div>
    </section>
  );
}

/** Page shell for register-type tools: intro + table, full width. */
export function RegisterPage({ intro, children }: { intro?: React.ReactNode; children: React.ReactNode }) {
  return <div className="space-y-6">{intro}{children}</div>;
}
