import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, FileSpreadsheet, Search, X } from 'lucide-react';
import { ALL_ENTRIES, AUTHORITIES, valueText } from '../data/library';
import { toolById, type ToolDef } from '../data/tools';
import { plotMatches, roadMatches } from '../calc/rules';
import { downloadExcel } from '../lib/export';
import { num } from '../lib/format';
import { BottomBar, Footer, PageHeader, WRAP } from '../components/Shell';
import { ToolLink } from '../components/ToolLink';
import { Chip, Pill, refText } from '../components/ui';

const KIND = (id: string) => (id.includes('-std') || id.startsWith('nrm') || id.includes('parknorm') ? 'Standard' : 'Rule');

/** Topics in the sidebar. Each entry goes to the first group that matches its topic. */
const GROUPS: { id: string; title: string; re: RegExp; tools: string[] }[] = [
  { id: 'parking', title: 'Parking', re: /parking|passenger car/, tools: ['parking', 'parking-layout'] },
  { id: 'setbacks', title: 'Setbacks', re: /setback|building line|rear space|porch|chamfer/, tools: ['building-envelope'] },
  { id: 'coverage', title: 'Coverage, FAR and height', re: /coverage|far\b|height|storey|zones?$|basement/, tools: ['building-envelope', 'massing'] },
  { id: 'open', title: 'Open space and trees', re: /open space|tree|graveyard|recreation/, tools: ['green-infra', 'facilities'] },
  { id: 'scheme', title: 'Housing schemes', re: /scheme|plot categories|low income|mortgage|approval|development period|area development|corner shop/, tools: ['scheme-landuse', 'plot-schedule'] },
  { id: 'roads', title: 'Roads and streets', re: /road|lane|footpath/, tools: ['road-capacity', 'street-section'] },
  { id: 'facilities', title: 'Schools, health and services', re: /education|health|religion|public services/, tools: ['facilities'] },
  { id: 'use', title: 'Land use and conversion', re: /use|commerciali|conversion|corridor|home office|condominium|peri-urban|appeal|planning horizon|farm|marriage|filling|bus stand|shops/, tools: ['conversion-fee', 'site-verification'] },
  { id: 'water', title: 'Water and waste', re: /water|waste|toilet/, tools: ['infrastructure', 'rainwater'] },
  { id: 'other', title: 'Units and other', re: /./, tools: ['land-converter'] },
];
const groupOf = new Map(ALL_ENTRIES.map((r) => [r.id, GROUPS.find((g) => g.re.test(r.topic.toLowerCase()))!.id]));
const COUNT = Object.fromEntries(GROUPS.map((g) => [g.id, ALL_ENTRIES.filter((r) => groupOf.get(r.id) === g.id).length]));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Library() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [group, setGroup] = useState('');
  const [authority, setAuthority] = useState('');
  const [plot, setPlot] = useState('');
  const [road, setRoad] = useState('');
  const [onlyConflicts, setOnlyConflicts] = useState(false);
  useEffect(() => { document.title = 'Rules library · FPro Tools'; }, []);
  useEffect(() => { const p = params.get('q'); if (p !== null) { setQ(p); setGroup(''); } }, [params]);

  const rows = useMemo(() => {
    const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const p = num(plot), rw = num(road);
    return ALL_ENTRIES.filter((r) => {
      if (group && groupOf.get(r.id) !== group) return false;
      if (authority && r.authority !== authority) return false;
      if (onlyConflicts && !r.conflict) return false;
      if (Number.isFinite(p) && !plotMatches(r, p)) return false;
      if (Number.isFinite(rw) && !roadMatches(r, rw)) return false;
      const hay = `${r.topic} ${r.plain_english} ${r.quote} ${r.document} ${r.clause} ${r.id}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [q, group, authority, plot, road, onlyConflicts]);

  const exportXlsx = () => downloadExcel('fpro-rules-library', [{ name: 'Library', rows: [
    ['ID', 'Type', 'Authority', 'Document', 'Clause', 'Page', 'Topic', 'Plain English', 'Value', 'Unit', 'Quote', 'Conflict', 'Note'],
    ...rows.map((r) => [r.id, KIND(r.id), r.authority, r.document, r.clause, r.page, r.topic, r.plain_english, valueText(r.value), r.unit, r.quote, r.conflict ?? '', r.note ?? '']),
  ] }]);
  const small = 'h-10 max-w-full rounded-full border border-slate-200 bg-white px-4 text-[13px] font-medium outline-none focus:border-navy-950';
  const item = (id: string, title: string, n: number) => (
    <li key={id}><button type="button" aria-pressed={group === id} onClick={() => setGroup(id)} className={`flex min-h-[42px] w-full items-center justify-between gap-3 rounded-[14px] px-3.5 text-left text-[15px] transition-colors duration-150 ${group === id ? 'bg-navy-950 font-semibold text-white' : 'hover:bg-slate-100'}`}>{title}<span className={`num font-mono text-xs ${group === id ? 'text-white/70' : 'text-slate-500'}`}>{n}</span></button></li>
  );
  return (
    <>
      <PageHeader back={{ to: '/app', label: 'Dashboard' }} crumb="Library" title="Rules library" text="Every rule and standard the tools use, with its clause and page." actions={<Pill kind="dark" icon={FileSpreadsheet} onClick={exportXlsx} className="no-print">Export {rows.length} to Excel</Pill>} />
      <main className={`${WRAP} grid grid-cols-[minmax(0,1fr)] items-start gap-8 pt-8 lg:grid-cols-[250px_minmax(0,1fr)] lg:pt-12`}>
        <aside className="no-print lg:sticky lg:top-6"><p className="eyebrow mb-3 px-3.5 text-slate-500 max-lg:hidden">Topics</p>
          <ul className="max-lg:hidden">{item('', 'All rules', ALL_ENTRIES.length)}{GROUPS.map((g) => item(g.id, g.title, COUNT[g.id]))}</ul>
          <div className="scroll-quiet -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden"><Chip active={!group} count={ALL_ENTRIES.length} onClick={() => setGroup('')}>All</Chip>{GROUPS.map((g) => <Chip key={g.id} active={group === g.id} count={COUNT[g.id]} onClick={() => setGroup(g.id)}>{g.title}</Chip>)}</div>
        </aside>
        <div className="min-w-0">
          <div className="no-print flex h-[60px] items-center gap-3 rounded-full bg-white pl-5 pr-2.5 ring-2 ring-coral"><Search size={20} strokeWidth={1.75} className="shrink-0" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the rules" placeholder="Search words, a clause or a document" className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-500 sm:text-[17px]" style={{ outline: 'none' }} />{q && <button type="button" onClick={() => setQ('')} aria-label="Clear" className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 hover:bg-slate-200"><X size={15} strokeWidth={2} /></button>}</div>
          <div className="no-print mt-3 flex flex-wrap items-center gap-2">
            <select className={small} value={authority} onChange={(e) => setAuthority(e.target.value)} aria-label="Authority"><option value="">All authorities</option>{AUTHORITIES.map((a) => <option key={a}>{a}</option>)}</select>
            <input className={`${small} w-36`} inputMode="decimal" placeholder="Plot, marla" value={plot} onChange={(e) => setPlot(e.target.value)} aria-label="Plot size in marla (225 sq ft)" title="LDA marla of 225 sq ft" />
            <input className={`${small} w-36`} inputMode="decimal" placeholder="Road, ft" value={road} onChange={(e) => setRoad(e.target.value)} aria-label="Road width in feet" />
            <Chip active={onlyConflicts} onClick={() => setOnlyConflicts(!onlyConflicts)}>Conflicts only</Chip>
          </div>
          <p className="my-4 text-[13px] text-slate-600" aria-live="polite">{rows.length} {rows.length === 1 ? 'entry' : 'entries'}{q ? ` for “${q}”` : ''}</p>
          <ul className="space-y-4">
            {rows.map((r) => {
              const g = GROUPS.find((x) => x.id === groupOf.get(r.id))!;
              return (
                <li key={r.id} className="print-card rounded-[24px] border border-slate-200 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="head-3">{cap(r.topic)}</h2><span className="ref ref-tag">{refText(r)}</span></div>
                  <p className="mt-2 text-[15px] leading-6 sm:text-[17px] sm:leading-[26px]">{r.plain_english}</p>
                  <blockquote className="mt-3 border-l-2 border-coral pl-3 text-sm leading-6 text-slate-600">“{r.quote}”</blockquote>
                  <p className="mt-3 text-[13px] leading-5 text-slate-600">{KIND(r.id)} · {r.document} · <span className="font-mono text-xs">{r.id}</span></p>
                  {r.conflict && <p className="mt-3 flex items-start gap-2 rounded-[14px] bg-warn-soft px-3.5 py-2.5 text-[13px] leading-5 text-warn"><AlertTriangle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" /><span><b>Documents disagree.</b> {r.conflict}</span></p>}
                  {r.note && <p className="mt-2 text-[13px] leading-5 text-slate-600">Note: {r.note}</p>}
                  <div className="no-print mt-4 flex flex-wrap items-center gap-2"><span className="mr-1 text-[13px] text-slate-600">Tools on this topic</span>{g.tools.map(toolById).filter((t): t is ToolDef => !!t).map((t) => <ToolLink key={t.id} tool={t} className="flex h-9 items-center rounded-full border border-slate-200 px-3.5 text-[13px] font-semibold transition-colors duration-150 hover:border-navy-950/40">{t.name}</ToolLink>)}</div>
                  <details className="mt-3 text-[13px] text-slate-600"><summary className="cursor-pointer font-semibold text-navy-950">Values{r.unit ? ` (${r.unit})` : ''}</summary><p className="mt-1 whitespace-pre-wrap break-words font-mono text-xs leading-5">{valueText(r.value)}</p></details>
                </li>
              );
            })}
          </ul>
          {rows.length === 0 && <div className="rounded-[24px] bg-slate-100 p-8 text-center"><p className="head-3">Nothing matches</p><p className="mt-1 text-[15px] text-slate-600">Clear a filter, or confirm the rule with the authority.</p></div>}
          <p className="mt-6 text-[13px] text-slate-600">Clause numbers and pages are shown so you can check the source. The library is a summary, and the published rules are the authority.</p>
        </div>
      </main>
      <Footer /><BottomBar />
    </>
  );
}
