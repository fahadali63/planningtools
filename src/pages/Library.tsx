import { useMemo, useState } from 'react';
import { AlertTriangle, Filter, LibraryBig, Search } from 'lucide-react';
import { ALL_ENTRIES, AUTHORITIES, valueText } from '../data/library';
import { plotMatches, roadMatches } from '../calc/rules';
import { HoverHeading, Reveal } from '../components/motion';
import { SourceBadge } from '../components/SourceBadge';
import { citeRule } from '../data/types';
import { downloadExcel } from '../lib/export';
import { num } from '../lib/format';

const KIND = (id: string) => (id.includes('-std') || id.startsWith('nrm') || id.includes('parknorm') ? 'Standard' : 'Rule');

export default function Library() {
  const [q, setQ] = useState('');
  const [authority, setAuthority] = useState('');
  const [topic, setTopic] = useState('');
  const [plot, setPlot] = useState('');
  const [road, setRoad] = useState('');
  const [onlyConflicts, setOnlyConflicts] = useState(false);
  const topics = useMemo(() => [...new Set(ALL_ENTRIES.map((r) => r.topic))].sort(), []);

  const rows = useMemo(() => {
    const ql = q.toLowerCase().trim();
    const p = num(plot), rw = num(road);
    return ALL_ENTRIES.filter((r) => {
      if (authority && r.authority !== authority) return false;
      if (topic && r.topic !== topic) return false;
      if (onlyConflicts && !r.conflict) return false;
      if (Number.isFinite(p) && !plotMatches(r, p)) return false;
      if (Number.isFinite(rw) && !roadMatches(r, rw)) return false;
      if (ql && !`${r.topic} ${r.plain_english} ${r.quote} ${r.document} ${r.clause} ${r.id}`.toLowerCase().includes(ql)) return false;
      return true;
    });
  }, [q, authority, topic, plot, road, onlyConflicts]);

  const exportXlsx = () => downloadExcel('fpro-rules-library', [{ name: 'Library', rows: [
    ['ID', 'Type', 'Authority', 'Document', 'Clause', 'Page', 'Topic', 'Plain English', 'Value', 'Unit', 'Quote', 'Conflict', 'Note'],
    ...rows.map((r) => [r.id, KIND(r.id), r.authority, r.document, r.clause, r.page, r.topic, r.plain_english, valueText(r.value), r.unit, r.quote, r.conflict ?? '', r.note ?? '']),
  ] }]);

  const input = 'w-full rounded-lg border border-navy-950/[0.14] bg-white px-3 py-2 text-sm outline-none focus:border-navy-500 focus:ring-2 focus:ring-navy-100';
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Reveal>
        <div className="max-w-3xl">
          <div>
            <HoverHeading text="Rules library" className="text-[32px] leading-[1.1] text-navy-950 sm:text-[40px]" />
            <p className="mt-3 text-[15px] leading-6 text-slate-600">Every rule and standard extracted from your library PDFs, with the source quote. {ALL_ENTRIES.length} entries.</p>
          </div>
        </div>
      </Reveal>

      <section className="no-print rounded-2xl border border-navy-950/[0.08] bg-white p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-navy-950"><Filter size={16} className="text-slate-400" /> Filters</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="relative lg:col-span-2"><span className="sr-only">Search</span>
            <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
            <input className={`${input} pl-9`} placeholder="Search words, clause, id…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <select className={input} value={authority} onChange={(e) => setAuthority(e.target.value)} aria-label="Authority">
            <option value="">All authorities</option>{AUTHORITIES.map((a) => <option key={a}>{a}</option>)}
          </select>
          <select className={input} value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic">
            <option value="">All topics</option>{topics.map((t) => <option key={t}>{t}</option>)}
          </select>
          <input className={input} inputMode="decimal" placeholder="Plot size (marla)" value={plot} onChange={(e) => setPlot(e.target.value)} aria-label="Plot size in marla" />
          <input className={input} inputMode="decimal" placeholder="Road width (ft)" value={road} onChange={(e) => setRoad(e.target.value)} aria-label="Road width in feet" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={onlyConflicts} onChange={(e) => setOnlyConflicts(e.target.checked)} /> Only show conflicts</label>
          <span className="text-slate-500">{rows.length} shown</span>
          <button type="button" onClick={exportXlsx} className="ml-auto rounded-lg border border-navy-950/[0.14] px-3 py-1.5 text-xs font-medium text-navy-950 hover:bg-navy-50">Export shown to Excel</button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Plot sizes use the LDA marla of 225 sq ft.</p>
      </section>

      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} className="print-card group rounded-2xl border border-navy-950/[0.08] bg-white p-4 transition-colors duration-150 hover:border-navy-950/20">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] text-slate-500">{KIND(r.id)}</span>
              <span className="text-sm font-medium text-navy-950"><span className="">{r.topic}</span></span>
              <span className="text-xs text-slate-400">{r.id}</span>
              {r.conflict && <span className="inline-flex items-center gap-1 rounded-md bg-[#c8102e]/[0.05] px-2 py-0.5 text-[11px] font-medium text-[#a50e27]"><AlertTriangle size={12} /> Conflict</span>}
            </div>
            <p className="mt-1.5 text-sm text-slate-800">{r.plain_english}</p>
            <blockquote className="mt-2 border-l-2 border-gold-300 pl-3 text-xs italic text-slate-600">"{r.quote}"</blockquote>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <SourceBadge source={citeRule(r)} />
              {r.unit && <span className="text-xs text-slate-500">Unit: {r.unit}</span>}
            </div>
            {r.conflict && <p className="mt-2 rounded-lg bg-[#c8102e]/[0.05] px-3 py-1.5 text-xs text-[#a50e27]"><b>Conflict:</b> {r.conflict}</p>}
            {r.note && <p className="mt-1 text-xs text-slate-500"><b>Note:</b> {r.note}</p>}
            <details className="mt-2 text-xs text-slate-600">
              <summary className="cursor-pointer font-medium text-navy-950">Values</summary>
              <p className="mt-1 whitespace-pre-wrap break-words font-mono">{valueText(r.value)}</p>
            </details>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="rounded-xl bg-white p-6 text-center text-sm text-slate-600">No entries match. Clear a filter.</p>}
    </div>
  );
}
