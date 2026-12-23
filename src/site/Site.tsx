// The FPro website: what FPro is, how it works and where its answers come from.
// Counts, limits and document names are read from the app's own data, so the page cannot drift from the product.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, Calculator, Check, DraftingCompass, Layers3, ChevronRight, Download, FileText, FileUp, Globe, Grid2x2, Languages, Minus, Plus, Search, WifiOff } from 'lucide-react';
import { STAGES, TOOLS, stageById, toolById, toolsByStage } from '../data/tools';
import { DOCUMENTS, RULES, STANDARDS } from '../data/library';
import { ADVISORY } from '../components/ResultCard';
import { HeroStats, Notch, SitePlan } from '../components/Shell';
import { Logo } from '../components/brand';
import { ClauseRef, Keycap, MOD, Pill, refText } from '../components/ui';
import { WORKS_WITH } from '../lib/fileIntent';
import { CAD_POINTS, CAD_TOOLS, GIS_OPENS, GIS_POINTS, GIS_TOOLS } from '../data/workspaces';
import { APP, APP_FILES } from '../data/app';
import { plotCheck } from '../lib/plotCheck';
import { fmt } from '../lib/format';
import { version } from '../../package.json';

const NAV = [{ to: '#product', label: 'Product' }, { to: '#maps', label: 'GIS and CAD' }, { to: '#tools', label: 'Tools' }, { to: '#how', label: 'How it works' }, ...(APP.ready ? [{ to: '#download', label: 'Download' }] : []), { to: '#faq', label: 'FAQ' }];
const PDFS = 12; // files in ./library
const W = 'mx-auto w-full max-w-[1440px] px-4 sm:px-10 min-[1180px]:px-16';
const TEN = plotCheck(10);
const TOTAL = RULES.length + STANDARDS.length;
const CONFLICTS = [...RULES, ...STANDARDS].filter((r) => r.conflict).length;

const PROBLEMS = [
  { icon: BookOpen, t: 'Rules sit in long PDFs', d: 'Setbacks, coverage and land use limits are spread across many bylaws. Some are scans with no searchable text.' },
  { icon: Calculator, t: 'Numbers come without a source', d: 'A spreadsheet gives a figure but not the clause behind it, so someone has to check it again by hand.' },
  { icon: Grid2x2, t: 'Every task needs a different tool', d: 'Population, drainage, traffic and cost each live in their own app or sheet, with their own inputs.' },
  { icon: WifiOff, t: 'Field work is often offline', d: "Site visits and office machines don't always have a steady connection, and most online tools need one." },
];
const PROOF = [
  ['The clause and page', 'Each rule names its document, clause and page, so you can open the source and check it.'],
  ['Inputs, formula and assumptions', 'You see what went in and how the figure was worked out, not just the number.'],
  ['Conflicts are flagged', `When two rules give different limits, FPro shows both instead of quietly picking one. The library has ${CONFLICTS} of these.`],
  ['Gaps are honest', "If a value isn't in the library, FPro says so and asks you to enter it."],
];
const ONLINE = TOOLS.filter((t) => t.online).map((t) => t.name);
const SPACES = [
  { id: 'gis', name: 'FPro GIS', to: '/gis', icon: Layers3, n: `${GIS_TOOLS} map tools`, d: 'Open your layers, study the land and measure what is near what, without another GIS program.', points: GIS_POINTS, alt: 'FPro GIS showing the districts of Punjab coloured by the literacy rate of the 2023 census', note: 'Districts of Punjab by literacy rate, census 2023. Grey districts have no figure. Boundaries: geoBoundaries.' },
  { id: 'cad', name: 'FPro CAD', to: '/cad', icon: DraftingCompass, n: `${CAD_TOOLS} drawing tools`, d: 'Draw and change plans in real sizes, then print them to scale or open them in AutoCAD.', points: CAD_POINTS, alt: 'FPro CAD showing a 10 marla plot with its setback lines and dimensions', note: `A 10 marla plot in an approved scheme, with the setbacks from ${refText(TEN.env.setbackRule)}.` },
];
const STEPS = [
  { icon: ArrowUpRight, t: 'Open FPro', d: 'Open it in your browser. There is nothing to sign up for and no key to paste in.' },
  { icon: FileUp, t: 'Type or drop a file', d: `Ask in plain words, press ${MOD} K, or drop a site boundary or survey file onto the page.` },
  { icon: Check, t: 'Use the answer and its source', d: 'Check the inputs, formula and clause, then use the figure in your report or drawing.' },
];
const APP_STEPS = [
  ['Download the file', 'Nothing needs installing. Choose the installer version if you want FPro in the Start menu.'],
  ['Double-click to open it', 'Windows may say the publisher is unknown, because the app has no paid certificate. Click More info, then Run anyway.'],
  ['Come back for updates', 'The app does not update by itself. This page always has the newest version.'],
];
const FAQ = [
  ['Is FPro official advice?', 'No. Every result is a planning-level estimate. Confirm it with the relevant authority before you rely on it.'],
  ['Does it need the internet?', `You need it to open the page. After that, ${TOOLS.filter((t) => !t.online).length} of the ${TOOLS.length} tools work without it. These need it to fetch maps, weather or satellite images: ${ONLINE.join(', ')}. FPro GIS still opens, draws and measures your own files without it, and the GeoTIFF Map Maker needs it only for a background.`],
  ['Where do the rules come from?', `From ${PDFS} regulation PDFs, read clause by clause: the LDA building, land use, master plan and housing scheme rules, the Punjab housing scheme and land use plan rules, and the National Reference Manual. Each value keeps its document, clause, page and a short quote. FPro never fills a gap with a guess.`],
  ['Can I search in Roman Urdu?', 'Yes. Type “kitne ghar chahiye” or “sarak ki chorai” and FPro shows the tools that fit. You can mix Urdu and English words.'],
  ['Do I need QGIS or AutoCAD?', `Not for everyday planning work. FPro GIS and FPro CAD are part of FPro and run in your browser. FPro GIS opens ${GIS_OPENS.join(', ')}. FPro CAD opens and saves DXF. Neither opens DWG, which is a closed format: save it as DXF first.`],
  ['What files can I drop in?', `${WORKS_WITH.join(', ')}. FPro looks at the file, says what it is, and lists the tools that can open it. The file is read on your device and is not uploaded.`],
];

/** One question, with its answer folded away until asked for. */
function Question({ q, a, open, onToggle, id }: { q: string; a: string; open: boolean; onToggle: () => void; id: string }) {
  return (
    <li className={`rounded-[24px] border transition-colors duration-150 ${open ? 'border-transparent bg-slate-100' : 'border-slate-200'}`}>
      <h3><button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} className="flex min-h-[72px] w-full items-center justify-between gap-4 px-5 text-left sm:px-7"><span className="head-3">{q}</span><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${open ? 'bg-navy-950 text-white' : 'bg-slate-100'}`}>{open ? <Minus size={16} strokeWidth={2} /> : <Plus size={16} strokeWidth={2} />}</span></button></h3>
      <p id={id} hidden={!open} className="max-w-[640px] px-5 pb-6 text-[15px] leading-6 text-slate-600 sm:px-7">{a}</p>
    </li>
  );
}

export default function Site() {
  const [open, setOpen] = useState(0);
  const main = useRef<HTMLElement>(null);
  useEffect(() => { document.title = 'FPro Tools: planning answers you can cite'; }, []);
  const v = TEN.v, tool = toolById('building-envelope')!;
  const demo: [string, string][] = [['Storeys', v.max_storeys != null ? String(v.max_storeys) : 'Not in library'], ['Ground coverage', v.max_coverage_pct != null ? `${v.max_coverage_pct}%` : 'Not in library'], ['Height', v.max_height_ft != null ? `${v.max_height_ft} ft` : 'Not in library'], ['FAR', v.max_far ? `1 : ${v.max_far}` : 'Not in library']];
  return (
    <div id="product" className="scroll-smooth">
      <Notch nav={NAV} home="/" action={{ label: 'Open FPro', to: '/app' }}>
        <SitePlan width={TEN.width} depth={Math.round(TEN.depth)} label={`10 marla · ${fmt(TEN.env.maxGroundFloorSqft, 0)} sq ft covered`} />
        <div className="relative flex min-h-[540px] flex-col px-5 pb-6 pt-8 sm:px-8 lg:min-h-[700px] lg:pt-16">
          <div className="mx-auto w-full max-w-[760px] lg:text-center">
            <p className="on-dark inline-flex min-h-9 items-center gap-2 rounded-full py-1 pl-1.5 pr-3.5 text-[13px] font-semibold"><span className="rounded-full bg-coral px-2.5 py-0.5 text-xs">Offline</span>Built for urban, regional and rural planners in Pakistan</p>
            <h1 className="h-xl mt-6">Plan with answers <br className="hidden lg:block" />you can cite.</h1>
            <p className="mt-5 text-[15px] leading-6 text-white/70 sm:text-[17px] sm:leading-[27px] lg:mx-auto lg:max-w-[620px]">FPro is a toolkit with {TOOLS.length} planning tools. Check a plot, project a population or size a drain, and every answer shows the rule or formula it comes from.</p>
            <div className="mt-7 flex flex-wrap gap-2.5 lg:justify-center"><Pill to="/app" kind="accent" arrow>Open FPro</Pill><Pill href="#how" kind="dark">See how it works</Pill>{APP.ready && <Pill href="#download" kind="dark" icon={Download}>Windows app</Pill>}</div>
          </div>
          <div className="mt-10 flex flex-col gap-5 lg:mt-auto lg:flex-row lg:items-end lg:justify-between"><div className="max-lg:hidden"><Pill to="/tools" kind="dark" arrow>Browse {TOOLS.length} tools</Pill></div><HeroStats /></div>
        </div>
      </Notch>
      <main ref={main}>
        <section className={`${W} flex flex-wrap items-center gap-x-10 gap-y-4 pb-4 pt-6`} aria-label="Who it is for"><div><p className="eyebrow text-slate-500">Built for</p><p className="head-3 mt-1.5">Urban, regional and rural planners</p></div>
          <ul className="flex flex-wrap gap-2">{['Development authorities', 'Consultants', 'Students'].map((x) => <li key={x} className="flex h-10 items-center rounded-full border border-slate-200 px-4 text-sm font-semibold">{x}</li>)}</ul></section>

        <section className={`${W} py-16 sm:py-24`} aria-labelledby="problem">
          <p className="eyebrow text-coral-text">The problem</p><h2 id="problem" className="h-l mt-3 max-w-[1080px]">Planning checks are slow, and the answer rarely shows where it came from.</h2>
          <p className="mt-4 max-w-[640px] text-[17px] leading-[27px] text-slate-600">A single plot check can mean reading two regulations, a spreadsheet and an old file note.</p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{PROBLEMS.map((p) => <li key={p.t} className="rounded-[28px] bg-slate-100 p-6 sm:p-7"><span className="grid h-12 w-12 place-items-center rounded-[14px] bg-coral-soft text-coral-text"><p.icon size={21} strokeWidth={1.75} /></span><h3 className="head-3 mt-5">{p.t}</h3><p className="mt-2 text-[15px] leading-[23px] text-slate-600">{p.d}</p></li>)}</ul>
        </section>

        <section className="panel mx-3 rounded-[32px] px-5 py-14 text-[#fff] sm:mx-4 sm:px-12 sm:py-24" aria-labelledby="what">
          <div className="mx-auto max-w-[1312px]"><p className="eyebrow text-[#ff8a83]">What FPro is</p>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-6"><h2 id="what" className="h-l max-w-[720px]">One toolkit for every stage of a plan.</h2><p className="max-w-[440px] text-[17px] leading-[27px] text-white/70">FPro puts {TOOLS.length} planning tools and a library of {TOTAL} cited rules and standards in one place. There is no account and no API key.</p></div>
            <ul className="mt-12 grid gap-4 lg:grid-cols-3">
              {[{ icon: FileText, t: 'Every answer shows its clause', d: 'Results list the inputs, formula, source and assumptions. When a value comes from a rule, you see the clause and page.', x: <ClauseRef>{refText(TEN.env.envelopeRule)}</ClauseRef> },
                { icon: Globe, t: 'Your work stays with you', d: 'Tools run in your browser. Files you drop are read on your device and never uploaded.', x: <span className="inline-flex h-[26px] items-center gap-2 rounded-full bg-[#ffffff1f] px-3 text-xs"><Check size={13} strokeWidth={2} />None of your files are uploaded</span> },
                { icon: Languages, t: 'Ask in your own words', d: 'Type in English or Roman Urdu, or drop a KML, GeoJSON, CSV or DXF file to see the tools that fit.', x: <span className="flex items-center gap-2 font-mono text-xs text-white/70"><kbd className="rounded-md bg-[#f3f4f6] px-2 py-1 text-[11px] text-[#5c5f66]">{MOD} K</kbd>kitne ghar chahiye</span> }].map((c) => (
                <li key={c.t} className="flex flex-col items-start rounded-[28px] bg-raised p-6 sm:p-8"><span className="grid h-12 w-12 place-items-center rounded-[14px] bg-coral"><c.icon size={21} strokeWidth={1.75} /></span><h3 className="mt-6 text-[26px] font-bold leading-8 tracking-[-0.025em]">{c.t}</h3><p className="mb-6 mt-3 text-[15px] leading-[23px] text-white/70">{c.d}</p><span className="mt-auto">{c.x}</span></li>))}
            </ul></div>
        </section>

        <section className={`${W} py-16 sm:py-28`} aria-labelledby="see">
          <p className="eyebrow text-coral-text">See it work</p><h2 id="see" className="h-l mt-3 max-w-[960px]">Ask a question. Get the rule behind the answer.</h2>
          <div className="mt-10 grid items-center gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14">
            <div className="rounded-[32px] bg-[#d5d8dd] p-4 dark:bg-slate-200 sm:p-8">
              <div className="flex h-[60px] items-center gap-3 rounded-full bg-white px-5 text-[15px] font-medium sm:text-[17px]"><Search size={20} strokeWidth={1.75} className="shrink-0" /><span className="min-w-0 flex-1 truncate">how tall can I build on 10 marla</span><span className="hidden sm:block"><Keycap>Enter</Keycap></span></div>
              <div className="mt-4 rounded-[28px] bg-white p-5 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="head-3">{tool.name}</p><p className="mt-1 text-[13px] leading-5 text-slate-600">House in an approved scheme · 10 marla · 30 ft road</p></div><span className="flex h-[26px] items-center gap-2 rounded-full bg-slate-100 px-3 text-xs text-slate-600"><span className="font-mono text-[11px]">03</span>{stageById(tool.stage).title}</span></div>
                <dl className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">{demo.map(([k, x]) => <div key={k} className="rounded-[18px] bg-slate-100 px-4 py-3.5"><dt className="eyebrow !text-[10px] text-slate-500">{k}</dt><dd className="num mt-1 text-[26px] font-bold leading-8 tracking-[-0.02em]">{x}</dd></div>)}</dl>
                {TEN.env.envelopeRule && <p className="mt-4 flex flex-wrap items-center gap-2.5 text-[13px] leading-5 text-slate-600"><ClauseRef>{refText(TEN.env.envelopeRule)}</ClauseRef>{TEN.env.envelopeRule.document}</p>}
                <p className="mt-4 border-t border-slate-200 pt-4 text-[13px] text-slate-600">{ADVISORY}</p></div>
            </div>
            <ol className="space-y-7">{PROOF.map(([t, d], i) => <li key={t} className="flex gap-5"><span className="pt-1 font-mono text-xs text-coral-text">0{i + 1}</span><div><h3 className="head-3">{t}</h3><p className="mt-1 text-[15px] leading-[23px] text-slate-600">{d}</p></div></li>)}</ol>
          </div>
        </section>

        <section id="maps" className={`${W} pb-16 sm:pb-28`} aria-labelledby="maps-h">
          <p className="eyebrow text-coral-text">Maps and drawings</p><h2 id="maps-h" className="h-l mt-3 max-w-[900px]">A full GIS and a full CAD, built in.</h2>
          <p className="mt-4 max-w-[640px] text-[17px] leading-[27px] text-slate-600">Both belong to FPro and work together. Send a map layer to CAD to draw on it, then send the drawing back to its place on the map.</p>
          <ul className="mt-10 grid gap-4 lg:grid-cols-2">{SPACES.map((s) => <li key={s.id} className="flex flex-col overflow-hidden rounded-[32px] bg-slate-100">
            <figure className="paper m-3 mb-0 overflow-hidden rounded-[24px] border border-slate-200 bg-white"><img src={`/site/${s.id}.webp`} width={1440} height={880} loading="lazy" decoding="async" alt={s.alt} className="block h-auto w-full" /></figure>
            <div className="flex flex-1 flex-col p-6 sm:p-8"><p className="text-[12px] leading-5 text-slate-600">{s.note}</p>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><h3 className="flex items-center gap-3 text-[26px] font-bold leading-8 tracking-[-0.025em]"><s.icon size={24} strokeWidth={1.75} />{s.name}</h3><span className="num rounded-full bg-white px-3 py-1 text-[13px] font-semibold">{s.n}</span></div>
              <p className="mt-3 text-[15px] leading-[23px] text-slate-600">{s.d}</p>
              <ul className="mb-7 mt-5 space-y-2.5">{s.points.map((x) => <li key={x} className="flex gap-3 text-[15px] leading-[23px]"><Check size={16} strokeWidth={2} className="mt-1 shrink-0 text-coral-text" />{x}</li>)}</ul>
              <span className="mt-auto"><Pill to={s.to} kind="secondary" arrow>{`Open ${s.name}`}</Pill></span></div></li>)}</ul>
        </section>

        <section id="tools" className="bg-[#d5d8dd] py-16 dark:bg-slate-100 sm:py-24" aria-labelledby="inside"><div className={W}>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6"><div><p className="eyebrow text-[#a8332c] dark:text-coral-text">What's inside</p><h2 id="inside" className="h-l mt-3 max-w-[760px]">{TOOLS.length} tools across {STAGES.length} stages of planning.</h2></div><Pill to="/tools" kind="secondary" arrow>Browse all tools</Pill></div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{STAGES.map((s) => <li key={s.id}><Link to={`/tools#${s.id}`} className="flex h-full min-h-[180px] flex-col rounded-[24px] bg-white p-6 transition-transform duration-150 hover:-translate-y-0.5"><span className="flex items-start justify-between"><span className="grid h-11 w-11 place-items-center rounded-[14px] bg-slate-100"><s.icon size={20} strokeWidth={1.75} /></span><span className="font-mono text-xs text-slate-500">{String(s.step).padStart(2, '0')}</span></span><span className="head-3 mt-6">{s.title}</span><span className="mt-0.5 text-[13px] leading-5 text-slate-600">{s.hint}</span><span className="mt-3 text-[13px] font-semibold text-coral-text">{toolsByStage(s.id).length} tools</span></Link></li>)}</ul>
        </div></section>

        <section id="how" className={`${W} py-16 sm:py-28`} aria-labelledby="steps"><p className="eyebrow text-coral-text">How it works</p><h2 id="steps" className="h-l mt-3 max-w-[860px]">Three steps from question to cited answer.</h2>
          <ol className="mt-10 grid gap-4 lg:grid-cols-3">{STEPS.map((s, i) => <li key={s.t} className="rounded-[28px] border border-slate-200 p-6 sm:p-8"><span className="flex items-start justify-between"><span className="text-[48px] font-extrabold leading-[52px] tracking-[-0.03em] text-coral">0{i + 1}</span><span className="grid h-12 w-12 place-items-center rounded-full bg-navy-950 text-white"><s.icon size={19} strokeWidth={1.75} /></span></span><h3 className="mt-4 text-[26px] font-bold leading-8 tracking-[-0.025em]">{s.t}</h3><p className="mt-3 text-[15px] leading-[23px] text-slate-600">{s.d}</p></li>)}</ol></section>

        <section id="library" className="mx-3 rounded-[32px] bg-slate-100 px-5 py-14 sm:mx-4 sm:px-12 sm:py-20" aria-labelledby="lib"><div className="mx-auto grid max-w-[1312px] gap-10 lg:grid-cols-2 lg:gap-16">
          <div><p className="eyebrow text-coral-text">Where the answers come from</p><h2 id="lib" className="head-1 mt-3">{TOTAL} rules and standards, each with its clause.</h2><p className="mt-4 text-[17px] leading-[27px] text-slate-600">FPro's library was built by reading {PDFS} regulation PDFs, including scanned ones. {RULES.length} entries are rules and {STANDARDS.length} are standards, and each keeps the clause it was taken from.</p>
            <dl className="my-7 grid grid-cols-3 gap-3">{[[RULES.length, 'rules'], [STANDARDS.length, 'standards'], [PDFS, 'source PDFs read']].map(([n, k]) => <div key={k} className="flex flex-col-reverse justify-end rounded-[20px] bg-white p-4 sm:p-5"><dt className="text-[13px] leading-5 text-slate-600">{k}</dt><dd className="num text-[28px] font-bold leading-8 tracking-[-0.02em]">{n}</dd></div>)}</dl>
            <p className="text-[13px] text-slate-600">{ADVISORY}</p></div>
          <ul className="self-start overflow-hidden rounded-[28px] bg-white">{DOCUMENTS.map((d) => <li key={d} className="border-b border-slate-200 last:border-0"><Link to={`/library?q=${encodeURIComponent(d)}`} className="flex min-h-[58px] items-center gap-4 px-5 py-3 text-[15px] font-semibold leading-5 transition-colors duration-150 hover:bg-slate-50"><FileText size={18} strokeWidth={1.75} className="shrink-0" /><span className="flex-1">{d.replace('Lahore Development Authority', 'LDA')}</span><ChevronRight size={16} strokeWidth={1.75} className="text-slate-500" /></Link></li>)}</ul></div></section>

        {APP.ready && <section id="download" className="panel mx-3 mt-16 rounded-[32px] px-5 py-14 text-[#fff] sm:mx-4 sm:mt-28 sm:px-12 sm:py-20" aria-labelledby="download-h"><div className="mx-auto grid max-w-[1312px] gap-10 lg:grid-cols-2 lg:gap-16">
          <div><p className="eyebrow text-coral">Windows app</p><h2 id="download-h" className="head-1 mt-3">Keep FPro on your own computer.</h2><p className="mt-4 max-w-[560px] text-[17px] leading-[27px] text-white/70">The same {TOOLS.length} tools in one window, without a browser. Online maps still need the internet. It is free.</p>
            <div className="mt-7 flex flex-wrap gap-2.5"><Pill href={APP_FILES.portable} kind="accent" icon={Download}>Download for Windows</Pill><Pill href={APP_FILES.setup} kind="dark">Installer version</Pill></div>
            <p className="mt-4 text-[13px] leading-5 text-white/70">Version <span className="font-mono text-xs">{APP.version}</span>, for 64-bit Windows, more than 100 MB. <a href={APP_FILES.page} className="underline underline-offset-4 hover:text-[#fff]">All files on GitHub</a></p></div>
          <ol className="space-y-6 self-center">{APP_STEPS.map(([t, d], i) => <li key={t} className="flex gap-5"><span className="pt-1 font-mono text-xs text-coral">0{i + 1}</span><div><h3 className="head-3">{t}</h3><p className="mt-1 text-[15px] leading-[23px] text-white/70">{d}</p></div></li>)}</ol></div></section>}
        <section id="faq" className={`${W} grid gap-10 py-16 sm:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:gap-16`} aria-labelledby="faq-h"><div><p className="eyebrow text-coral-text">FAQ</p><h2 id="faq-h" className="head-1 mt-3">Questions planners ask first.</h2><p className="mb-6 mt-4 text-[15px] leading-6 text-slate-600">Missing a tool you need? Tell us what to build next.</p><Pill to="/suggestions" kind="secondary" arrow>Suggest a tool</Pill></div>
          <ul className="space-y-3">{FAQ.map(([q, a], i) => <Question key={q} id={`a${i}`} q={q} a={a} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} />)}</ul></section>

        <section className="panel mx-3 rounded-[32px] px-5 py-20 text-center text-[#fff] sm:mx-4 sm:py-28"><p className="eyebrow text-[#ff8a83]">Start now</p><h2 className="h-xl mt-4">Check your first plot now.</h2><p className="mx-auto mb-8 mt-5 max-w-[540px] text-[17px] leading-[27px] text-white/70">Open FPro, type your plot size and see what you can build, with the clause it comes from.</p><div className="flex flex-wrap justify-center gap-2.5"><Pill to="/app" kind="accent" arrow>Open FPro</Pill><Pill to="/suggestions" kind="dark">Suggest a tool</Pill></div></section>
      </main>
      <footer className={`${W} pb-12 pt-14`}>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]"><div><Logo size={42} /><p className="mt-5 max-w-[320px] text-sm leading-6 text-slate-600">Planning tools for Pakistan. Your files never leave this device.</p></div>
          {([['Product', [['#what', 'What FPro is'], ['#maps', 'GIS and CAD'], ['#how', 'How it works'], ['#tools', 'Tools'], ...(APP.ready ? [['#download', 'Windows app']] : []), ['#faq', 'FAQ']]], ['Library', [['/library', 'Rules library'], ['/suggestions', 'Suggest a tool'], ['/about', 'About and credits']]]] as [string, [string, string][]][]).map(([h, l]) => <nav key={h} aria-label={h}><p className="eyebrow text-slate-500">{h}</p><ul className="mt-3 space-y-1">{l.map(([to, x]) => <li key={to}>{to.startsWith('#') ? <a href={to} className="inline-flex min-h-8 items-center text-[15px] font-medium hover:underline">{x}</a> : <Link to={to} className="inline-flex min-h-8 items-center text-[15px] font-medium hover:underline">{x}</Link>}</li>)}</ul></nav>)}</div>
        <div className="mt-12 flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-6 text-[13px] text-slate-600"><p>{ADVISORY}</p><p>FPro Tools <span className="font-mono text-xs">v{version}</span></p></div>
      </footer>
    </div>
  );
}
