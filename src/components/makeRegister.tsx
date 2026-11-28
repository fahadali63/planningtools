import type { ReactNode } from 'react';
import { ToolPage } from './ToolPage';
import { RegisterTable, useRegister, type Column, type Row } from './Register';

export interface RegisterConfig {
  id: string;
  intro: ReactNode;
  title: string;
  columns: Column[];
  initial: Row[];
  statusKey?: string;
  goodStatuses?: string[];
  badStatuses?: string[];
  derived?: { label: string; value: (r: Row) => string | number; tone?: (r: Row) => 'good' | 'bad' | undefined }[];
  /** Named starter lists the user can load (replaces the rows). */
  presets?: Record<string, Row[]>;
  /** Summary or drawing shown above the table, computed from the rows. */
  summary?: (rows: Row[]) => ReactNode;
  notes?: string[];
}

/** Builds a register-type tool page from a config. */
export function makeRegister(c: RegisterConfig) {
  return function RegisterTool() {
    const [rows, setRows, reset] = useRegister(`reg-${c.id}`, c.initial);
    return (
      <ToolPage id={c.id} onReset={reset} intro={c.intro} inputs={null}
        result={
          <div className="space-y-6">
            {c.presets && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-xs text-slate-500">Load a starter list</span>
                {Object.entries(c.presets).map(([name, list]) => (
                  <button key={name} type="button" onClick={() => setRows(list)} className="h-8 rounded-md border border-navy-950/[0.1] bg-white px-3 text-sm text-navy-950 hover:bg-slate-100">{name}</button>
                ))}
              </div>
            )}
            {c.summary?.(rows)}
            <RegisterTable columns={c.columns} rows={rows} setRows={setRows} fileName={`fpro-${c.id}`} title={c.title}
              statusKey={c.statusKey} goodStatuses={c.goodStatuses} badStatuses={c.badStatuses} derived={c.derived} />
            {c.notes && (
              <ul className="space-y-1 text-xs leading-5 text-slate-500">
                {c.notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
          </div>
        }
      />
    );
  };
}

export const daysBetween = (a?: string, b?: string) => {
  if (!a) return '';
  const t0 = new Date(a).getTime(), t1 = b ? new Date(b).getTime() : Date.now();
  return Number.isFinite(t0) && Number.isFinite(t1) ? Math.round((t1 - t0) / 86400000) : '';
};
