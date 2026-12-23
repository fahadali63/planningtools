import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, DraftingCompass, FileUp, FolderOpen, Layers3, Ruler, WifiOff } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { Link } from 'react-router-dom';
import { STAGES, TOOLS, stageById, toolsByStage, toolById, type ToolDef } from '../data/tools';
import { ALL_ENTRIES, DOCUMENTS } from '../data/library';
import { useSettings } from '../store/settings';
import { useSearch } from '../store/search';
import { ADVISORY } from '../components/ResultCard';
import { ClauseCard } from '../components/ClauseCard';
import { PlotPlan } from '../components/PlotPlan';
import { ToolLink } from '../components/ToolLink';
import { BottomBar, Footer, Notch, SearchBar, WRAP } from '../components/Shell';
import { Chip, ClauseRef, Pill, SectionHead, StatusBadge, refText } from '../components/ui';
import { fmt } from '../lib/format';
import { PALETTE } from '../lib/charts';
import { usePersisted } from '../lib/storage';
import { loadIndex, loadRows, type Cell } from '../lib/pakdata';
import { CHECK_ROAD, PLOTS, plotCheck, plotName } from '../lib/plotCheck';

// Every figure on this page is read from the library, from the Pakistan data tables or from this browser. Nothing is sample data.
const START = ['building-envelope', 'gis-converter', 'population', 'simulator'];
const CARD = 'rounded-[28px] border border-slate-200 bg-white p-5 sm:p-6';

/** Tools that hold figures the planner typed on this device. */
function savedTools(): ToolDef[] {
  try { return [...new Set(Object.keys(localStorage).filter((k) => k.startsWith('fpro:inputs:')).map((k) => k.slice(12).replace(/^(idx|reg)-/, '')))].map(toolById).filter((t): t is ToolDef => !!t); } catch { return []; }
}
function ToolRow({ tool }: { tool: ToolDef }) {
  return (
    <ToolLink tool={tool} className="group flex min-h-[68px] items-center gap-3.5 rounded-[18px] px-3 py-2.5 transition-colors duration-150 hover:bg-slate-100">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-slate-100 transition-colors duration-150 group-hover:bg-white"><tool.icon size={20} strokeWidth={1.75} /></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold leading-5">{tool.name}</span><span className="block truncate text-[13px] text-slate-600">{stageById(tool.stage).title}</span></span>
      <ArrowUpRight size={17} strokeWidth={1.75} className="shrink-0 text-slate-500" />
    </ToolLink>
  );
}

interface Table { cols: string[]; rows: Cell[][]; source: string }
function useTable(id: string) {
  const [t, setT] = useState<Table | null>(null);
  useEffect(() => { let on = true; Promise.all([loadIndex(), loadRows(id)]).then(([i, rows]) => { const s = i.sets.find((x) => x.id === id)!; if (on) setT({ cols: s.cols.map((c) => c.name), rows, source: s.source }); }).catch(() => {}); return () => { on = false; }; }, [id]);
  return t;
}
const FACTS: [string, string, string, number][] = [['population_2023', 'People', '', 0], ['annual_growth_rate_pct', 'Growth a year', '%', 2], ['population_density_per_sq_km', 'People per sq km', '', 0], ['urban_pct', 'Living in cities', '%', 1], ['avg_household_size', 'People per home', '', 2], ['literacy_rate_pct', 'Can read and write', '%', 1]];
function District() {
  const t = useTable('census_districts'), [name, setName] = usePersisted('dashboard-district', 'Lahore');
  const at = (k: string) => t!.cols.indexOf(k), row = t?.rows.find((r) => r[at('district')] === name) ?? t?.rows[0], names = useMemo(() => (t ? t.rows.map((r) => String(r[t.cols.indexOf('district')])).sort() : []), [t]);
  return (
    <section className={`${CARD} lg:col-span-7`} aria-labelledby="district">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow text-coral-text">Census 2023</p><h2 id="district" className="head-3 mt-1.5">Your district</h2></div>
        {row && <select aria-label="Choose a district" value={String(row[at('district')])} onChange={(e) => setName(e.target.value)} className="h-10 max-w-[220px] rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold">{names.map((n) => <option key={n}>{n}</option>)}</select>}</div>
      {row ? <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">{FACTS.map(([k, label, unit, d]) => { const v = row[at(k)], rank = typeof v === 'number' ? 1 + t!.rows.filter((r) => typeof r[at(k)] === 'number' && (r[at(k)] as number) > v).length : null; return (
        <div key={k} className="rounded-[18px] bg-slate-100 p-4"><dt className="text-[13px] text-slate-600">{label}</dt><dd className="num mt-1 text-[24px] font-bold leading-8 tracking-[-0.02em]">{typeof v === 'number' ? `${fmt(v, d)}${unit}` : 'No figure'}</dd>{rank && <dd className="text-xs text-slate-600">{rank} of {t!.rows.length}, highest first</dd>}</div>); })}</dl> : <p className="mt-5 text-sm text-slate-600">Loading the census table…</p>}
      <p className="mt-4 text-xs leading-5 text-slate-600">{t?.source}. <Link to="/tools/data-lab" className="font-semibold text-navy-950 underline underline-offset-2">See all columns in the Data Lab</Link></p>
    </section>
  );
}
function Cities() {
  const t = useTable('urban_centres'), top = useMemo(() => (t ? [...t.rows].sort((a, b) => (b[t.cols.indexOf('pop_2020')] as number) - (a[t.cols.indexOf('pop_2020')] as number)).slice(0, 7) : []), [t]), pop = (k: string) => top.map((r) => (r[t!.cols.indexOf(k)] as number) / 1e6);
  return (
    <section className={`${CARD} flex flex-col lg:col-span-5`} aria-labelledby="cities"><p className="eyebrow text-coral-text">Twenty years of growth</p><h2 id="cities" className="head-3 mt-1.5">Largest urban areas</h2><p className="mt-1 text-[13px] text-slate-600">Million people in the built-up area, 2000 and 2020</p>
      <div className="mt-4 min-h-[250px] flex-1">{t && <Bar options={{ indexAxis: 'y', scales: { y: { grid: { display: false } } } }} data={{ labels: top.map((r) => String(r[t.cols.indexOf('name')])), datasets: [{ label: '2000', data: pop('pop_2000'), backgroundColor: PALETTE[3] }, { label: '2020', data: pop('pop_2020'), backgroundColor: PALETTE[1] }] }} />}</div>
      <p className="mt-3 text-xs leading-5 text-slate-600">{t?.source}. Modelled, so it differs from the census.</p></section>
  );
}

function TryPlot() {
  const [m, setM] = useState(10);
  const { env, v, width, depth, oneSide } = plotCheck(m);
  const ref = refText(env.envelopeRule);
  const rows = [
    { k: 'Maximum height', v: typeof v.max_height_ft === 'number' ? `${v.max_height_ft} ft` : null, ref },
    { k: 'Floor area ratio', v: v.max_far ? `1 : ${v.max_far}` : null, ref },
    { k: 'Storeys', v: v.max_storeys != null ? String(v.max_storeys) : null, ref },
  ];
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,440px)]">
      <div className="rounded-[28px] bg-slate-100 p-5 sm:p-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Plot size">{PLOTS.map((p) => <Chip key={p} active={p === m} onClick={() => setM(p)}>{plotName(p)}</Chip>)}</div>
        <PlotPlan className="mt-6 h-auto w-full" width={width} depth={depth} road={CHECK_ROAD} front={v.building_line_ft ?? null} rear={v.rear_ft ?? null} sideLeft={oneSide ? 0 : v.side_ft ?? null} sideRight={v.side_ft ?? null}
          coveragePct={typeof v.max_coverage_pct === 'number' ? v.max_coverage_pct : null} setbackRef={refText(env.setbackRule)} coverageRef={ref} />
        <p className="mt-3 text-[13px] leading-5 text-slate-600">A house in an approved scheme on a {CHECK_ROAD} ft road, with an example plot shape. The marla here is 225 sq ft, as in the LDA rules.</p>
      </div>
      <div className="space-y-3" aria-live="polite">
        <div className="lead rounded-[28px] p-6 text-[#fff]">
          <div className="flex items-start justify-between gap-3"><p className="eyebrow pt-1.5 text-white/65">Max ground floor area</p><StatusBadge kind={env.envelopeRule ? 'library' : 'missing'} /></div>
          <p className="mt-2 flex items-baseline gap-2.5"><span key={m} className="num digits text-[48px] font-extrabold leading-[52px] tracking-[-0.03em]">{env.maxGroundFloorSqft ? fmt(env.maxGroundFloorSqft, 0) : '-'}</span><span className="text-white/65">sq ft</span></p>
          <p className="mt-2 text-sm leading-6 text-white/65">{typeof v.max_coverage_pct === 'number' ? `${v.max_coverage_pct}% of a ${plotName(m)} plot may be covered.` : 'Enter the value from the authority.'}</p>
          {env.envelopeRule && <p className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-white/12 pt-4 text-[13px] text-white/65"><ClauseRef>{ref}</ClauseRef>{env.envelopeRule.document}</p>}
        </div>
        {rows.map((r) => (
          <div key={r.k} className="flex min-h-[76px] items-center justify-between gap-3 rounded-[20px] border border-slate-200 px-4 py-3">
            <div><p className="text-[15px] font-semibold leading-5">{r.k}</p>{r.ref && <ClauseRef>{r.ref}</ClauseRef>}</div>
            {r.v ? <p className="num text-[28px] font-bold leading-8 tracking-[-0.02em]">{r.v}</p> : <StatusBadge kind="missing" />}
          </div>
        ))}
        <p className="pt-1 text-[13px] leading-5 text-slate-600">{ADVISORY}</p>
      </div>
    </div>
  );
}

export default function Home() {
  const recentIds = useSettings((s) => s.recent), recent = recentIds.map(toolById).filter((t): t is ToolDef => !!t).slice(0, 4), show = useSearch((s) => s.show);
  const [saved] = useState(savedTools), touched = new Set([...recent, ...saved].map((t) => t.stage)), live = TOOLS.filter((t) => t.online);
  useEffect(() => { document.title = 'Dashboard · FPro Tools'; }, []);
  const cards = recent.length ? recent : START.map(toolById).filter((t): t is ToolDef => !!t);
  return (
    <>
      <Notch>
        <div className="px-5 pb-8 pt-9 sm:px-8 lg:px-12 lg:pb-11 lg:pt-12">
          <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,620px)]">
            <div><p className="text-[13px] text-white/65">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><h1 className="head-1 mt-2">Dashboard</h1></div>
            <div><SearchBar placeholder={`Search ${TOOLS.length} tools and the rules`} />
              <div className="mt-3 flex flex-wrap gap-2"><label className="on-dark inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[13px] font-semibold hover:bg-white/15 focus-within:outline-2 focus-within:outline-[#fff]"><FileUp size={16} strokeWidth={1.75} /> Open a file<input type="file" className="sr-only" accept=".kml,.kmz,.geojson,.json,.csv,.dxf,.png,.jpg,.jpeg,.svg,.tif,.tiff,.zip" onChange={(e) => { const f = e.target.files?.[0]; if (f) show({ file: f }); e.target.value = ''; }} /></label>
                {(import.meta.env.DEV || import.meta.env.MODE === 'cad') && <Link to="/cad/plan" className="on-dark inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold hover:bg-white/15"><Ruler size={16} strokeWidth={1.75} /> Scheme Planner</Link>}<Link to="/gis" className="on-dark inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold hover:bg-white/15"><Layers3 size={16} strokeWidth={1.75} /> FPro GIS</Link><Link to="/cad" className="on-dark inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold hover:bg-white/15"><DraftingCompass size={16} strokeWidth={1.75} /> FPro CAD</Link><Link to="/library" className="on-dark inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold hover:bg-white/15"><BookOpen size={16} strokeWidth={1.75} /> Rules library</Link><Link to="/tools" className="on-dark inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold hover:bg-white/15">All tools <ArrowRight size={16} strokeWidth={1.75} /></Link></div></div>
          </div>
        </div>
      </Notch>
      <main className={`${WRAP} space-y-16 pt-6 sm:space-y-20 sm:pt-8`}>
        <div className="grid gap-5 lg:grid-cols-12">
          <section className={`${CARD} lg:col-span-5`} aria-labelledby="continue"><p className="eyebrow text-coral-text">{recent.length ? 'Continue' : 'Start here'}</p><h2 id="continue" className="head-3 mb-3 mt-1.5">{recent.length ? 'Tools you used last' : 'Good first tools'}</h2><div className="-mx-3">{cards.map((t) => <ToolRow key={t.id} tool={t} />)}</div></section>
          <section className={`${CARD} lg:col-span-4`} aria-labelledby="saved"><p className="eyebrow text-coral-text">On this device</p><h2 id="saved" className="head-3 mb-3 mt-1.5">Your saved figures</h2>
            {saved.length ? <><div className="-mx-3">{saved.slice(0, 4).map((t) => <ToolRow key={t.id} tool={t} />)}</div>{saved.length > 4 && <p className="mt-2 text-[13px] text-slate-600">And {saved.length - 4} more. A tool keeps what you typed until you reset it.</p>}</> : <div className="rounded-[18px] bg-slate-100 p-5"><FolderOpen size={22} strokeWidth={1.75} /><p className="mt-3 text-sm leading-6 text-slate-600">Nothing saved yet. When you change a figure in a tool, it is kept here on your device so you can come back to it.</p></div>}</section>
          <section className="lead flex flex-col rounded-[28px] p-5 text-[#fff] sm:p-6 lg:col-span-3" aria-labelledby="lib"><p className="eyebrow text-white/65">Rules library</p><h2 id="lib" className="sr-only">Rules library</h2><p className="num mt-4 text-[56px] font-extrabold leading-[56px] tracking-[-0.03em]">{ALL_ENTRIES.length}</p><p className="mt-1 text-sm text-white/65">rules and standards</p><dl className="mb-6 mt-5 space-y-2.5 border-t border-white/12 pt-5 text-sm"><div className="flex justify-between"><dt className="text-white/65">Source documents</dt><dd className="num font-bold">{DOCUMENTS.length}</dd></div><div className="flex justify-between"><dt className="text-white/65">Conflicts to check</dt><dd className="num font-bold">{ALL_ENTRIES.filter((r) => r.conflict).length}</dd></div></dl><div className="mt-auto"><Pill to="/library" kind="accent" arrow>Open</Pill></div></section>
          <District /><Cities />
          <section className="rounded-[28px] bg-slate-100 p-5 sm:p-6 lg:col-span-12" aria-labelledby="maps"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow text-coral-text">Maps and satellite</p><h2 id="maps" className="head-3 mt-1.5">Start from a map</h2></div><p className="flex items-center gap-2 text-[13px] text-slate-600"><WifiOff size={15} strokeWidth={1.75} /> These need the internet. All other tools work without it.</p></div>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{live.map((t) => <li key={t.id}><ToolLink tool={t} className="group flex h-full items-start gap-3.5 rounded-[20px] bg-white p-4 transition-colors duration-150 hover:bg-ink hover:text-[#fff]"><t.icon size={21} strokeWidth={1.75} className="mt-0.5 shrink-0 text-coral-text group-hover:text-coral" /><span><span className="block text-[15px] font-semibold leading-5">{t.name}</span><span className="mt-1 block text-[13px] leading-[18px] text-slate-600 group-hover:text-[#ffffffa8]">{t.short}</span></span></ToolLink></li>)}</ul></section>
        </div>
        <section aria-labelledby="stages">
          <SectionHead id="stages" eyebrow={`${TOOLS.length} tools in ${STAGES.length} steps`} title="Your planning steps"><Pill to="/tools" kind="secondary" arrow>Open the full directory</Pill></SectionHead>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{STAGES.map((s) => <li key={s.id}><Link to={`/tools#${s.id}`} className="group flex h-full items-center gap-4 rounded-[20px] border border-slate-200 p-4 transition-colors duration-150 hover:border-navy-950/40"><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] ${touched.has(s.id) ? 'bg-coral text-[#fff]' : 'bg-slate-100'}`}><s.icon size={20} strokeWidth={1.75} /></span><span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold leading-5"><span className="mr-2 font-mono text-xs font-normal text-slate-500">{String(s.step).padStart(2, '0')}</span>{s.title}</span><span className="mt-0.5 block text-[13px] text-slate-600">{toolsByStage(s.id).length} tools{touched.has(s.id) ? ', started' : ''}</span></span><ArrowRight size={16} strokeWidth={1.75} className="shrink-0 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5" /></Link></li>)}</ol>
        </section>
        <section aria-labelledby="try"><SectionHead id="try" eyebrow="Quick check" title="What may this plot build?"><Pill to="/tools/building-envelope" kind="secondary" arrow>Open Building Envelope Checker</Pill></SectionHead><TryPlot /></section>
        <ClauseCard />
      </main>
      <Footer /><BottomBar />
    </>
  );
}
