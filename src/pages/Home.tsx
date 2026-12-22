import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Hammer, Scale, SlidersHorizontal, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STAGES, TOOLS, stageById, toolsByStage, toolById, type ToolDef } from '../data/tools';
import { RULES, STANDARDS } from '../data/library';
import { useSettings } from '../store/settings';
import { useSearch } from '../store/search';
import { ADVISORY } from '../components/ResultCard';
import { ClauseCard } from '../components/ClauseCard';
import { PlotPlan } from '../components/PlotPlan';
import { ToolLink } from '../components/ToolLink';
import { BottomBar, Footer, HeroStats, Notch, SearchBar, SitePlan, WRAP } from '../components/Shell';
import { Chip, ClauseRef, Pill, SectionHead, StatusBadge, refText } from '../components/ui';
import { fmt } from '../lib/format';
import { CHECK_ROAD, PLOTS, plotCheck, plotName } from '../lib/plotCheck';

// Every figure on this page is read from the library or from this browser. Nothing is sample data.
const TRY = ['setback 10 marla', 'FAR', 'naksha area', 'population 2040'];
const START = ['building-envelope', 'gis-converter', 'population', 'simulator'];
const TEN = plotCheck(10);

const std = (re: RegExp) => [...STANDARDS, ...RULES].find((r) => re.test(`${r.topic} ${r.plain_english}`));
const BASIS = [
  { icon: Scale, title: 'Bylaws and regulations', text: 'Setbacks, coverage, FAR and parking, each with its section and page.', ref: refText(TEN.env.envelopeRule) },
  { icon: Users, title: 'Planning standards', text: 'Schools, health, parks and open space, from the national reference manual and scheme rules.', ref: refText(std(/school|open space/i)) },
  { icon: Hammer, title: 'Standard formulas', text: 'Webster, Manning, Rational, Yamane and others, always named next to the result.', ref: 'Standard formula' },
  { icon: SlidersHorizontal, title: 'Your own figures', text: 'Where a rule is not in the library, you enter it and the result says so.', ref: 'Not in library' },
];

function ToolCard({ tool, dark }: { tool: ToolDef; dark: boolean }) {
  const st = stageById(tool.stage);
  return (
    <ToolLink tool={tool} className={`group flex min-h-[208px] flex-col rounded-[28px] p-5 transition-colors duration-150 ${dark ? 'panel text-[#fff]' : 'border border-slate-200 bg-white hover:border-navy-950/40'}`}>
      <span className="flex items-start justify-between">
        <span className={`grid h-12 w-12 place-items-center rounded-[14px] ${dark ? 'bg-[#ffffff1f]' : 'bg-slate-100'}`}><tool.icon size={21} strokeWidth={1.75} /></span>
        <span className={`grid h-9 w-9 place-items-center rounded-full transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px ${dark ? 'bg-coral' : 'bg-slate-100'}`}><ArrowUpRight size={17} strokeWidth={2} /></span>
      </span>
      <span className="head-3 mt-5">{tool.name}</span>
      <span className={`mt-1 text-[13px] leading-[18px] ${dark ? 'text-[#ffffffa8]' : 'text-slate-600'}`}>{tool.short}</span>
      <span className={`mt-auto flex h-[26px] items-center gap-2 self-start rounded-full px-2.5 text-xs ${dark ? 'bg-[#ffffff1f] text-[#ffffffcc]' : 'bg-slate-100 text-slate-700'}`}><span className="font-mono text-[11px]">{String(st.step).padStart(2, '0')}</span>{st.title}</span>
    </ToolLink>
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
  const recent = useSettings((s) => s.recent).map(toolById).filter((t): t is ToolDef => !!t).slice(0, 4);
  const show = useSearch((s) => s.show);
  useEffect(() => { document.title = 'Overview · FPro Tools'; }, []);
  const cards = recent.length ? recent : START.map(toolById).filter((t): t is ToolDef => !!t);
  return (
    <>
      <Notch hero>
        <SitePlan width={TEN.width} depth={Math.round(TEN.depth)} label={`10 marla · ${fmt(TEN.env.maxGroundFloorSqft, 0)} sq ft covered`} />
        <div className="relative flex min-h-[560px] flex-col px-5 pb-6 pt-7 sm:px-8 lg:min-h-[700px] lg:pt-14">
          <div className="mx-auto w-full max-w-[860px] lg:text-center">
            <p className="on-dark inline-flex min-h-9 max-w-full items-center gap-2 rounded-full py-1 pl-1.5 pr-3.5 text-[13px] font-semibold"><span className="rounded-full bg-coral px-2.5 py-0.5 text-xs">New</span><span className="min-w-0">One search for all {TOOLS.length} tools. Type it, or drop a file.</span></p>
            <h1 className="h-xl mt-6 lg:mt-7">Every planning check, <br className="hidden lg:block" />in one place.</h1>
            <p className="mt-5 text-[15px] leading-6 text-white/70 sm:text-[17px] sm:leading-[26px] lg:mx-auto lg:max-w-[620px]">Plot rules, GIS, population, climate and finance tools for planners in Pakistan. Each answer shows the clause it rests on. Works offline.</p>
          </div>
          <div className="mx-auto mt-6 w-full max-w-[640px]"><SearchBar /></div>
          <div className="mx-auto mt-5 flex w-full max-w-[640px] flex-wrap items-center gap-2 lg:justify-center"><span className="mr-1 text-[13px] text-white/65">Try</span>{TRY.map((t) => <Chip key={t} dark onClick={() => show({ q: t })}>{t}</Chip>)}
            <label className="on-dark inline-flex h-9 cursor-pointer items-center rounded-full px-3.5 text-[13px] font-semibold hover:bg-white/15 focus-within:outline-2 focus-within:outline-[#fff]">drop a .kml<input type="file" className="sr-only" accept=".kml,.kmz,.geojson,.json,.csv,.dxf,.png,.jpg,.jpeg,.svg,.tif,.tiff,.zip" onChange={(e) => { const f = e.target.files?.[0]; if (f) show({ file: f }); e.target.value = ''; }} /></label></div>
          <div className="mt-8 flex flex-col gap-5 lg:mt-auto lg:flex-row lg:items-end lg:justify-between"><div><Pill to="/tools" kind="accent" arrow>Explore all tools</Pill></div><HeroStats /></div>
        </div>
      </Notch>
      <main className={`${WRAP} space-y-16 pt-12 sm:space-y-24 lg:pt-20`}>
        <section aria-labelledby="continue">
          <SectionHead id="continue" eyebrow={recent.length ? 'Continue' : 'Start here'} title={recent.length ? 'Pick up where you left off' : 'Good first tools'}><Pill to="/tools" kind="secondary" arrow>See all tools</Pill></SectionHead>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map((t, i) => <ToolCard key={t.id} tool={t} dark={i === 0} />)}</div>
        </section>
        <section aria-labelledby="stages">
          <SectionHead id="stages" eyebrow={`${TOOLS.length} tools in ${STAGES.length} stages`} title="Browse by stage"><Pill to="/tools" kind="secondary" arrow>Open the full directory</Pill></SectionHead>
          <ul className="sm:grid sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {STAGES.map((s) => (
              <li key={s.id}><Link to={`/tools#${s.id}`} className="group flex items-center gap-4 border-b border-slate-200 py-3.5 transition-colors duration-150 sm:h-[168px] sm:flex-col sm:items-stretch sm:gap-0 sm:rounded-[24px] sm:border-0 sm:bg-slate-100 sm:p-5 sm:hover:bg-ink sm:hover:text-[#fff]">
                <span className="flex items-start justify-between"><span className="grid h-12 w-12 place-items-center rounded-[14px] bg-slate-100 transition-colors duration-150 sm:bg-white sm:group-hover:bg-coral"><s.icon size={21} strokeWidth={1.75} /></span><span className="hidden font-mono text-xs text-slate-500 group-hover:text-[#ffffffa8] sm:block">{String(s.step).padStart(2, '0')}</span></span>
                <span className="sm:mt-auto"><span className="head-3 block max-sm:text-[17px]">{s.title}</span><span className="mt-0.5 flex items-center gap-2 text-[13px] text-slate-600 sm:group-hover:text-[#ffffffa8]"><span className="sm:hidden">{String(s.step).padStart(2, '0')} ·</span>{toolsByStage(s.id).length} tools <ArrowRight size={14} strokeWidth={1.75} className="transition-transform duration-150 group-hover:translate-x-0.5" /></span></span>
              </Link></li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="try"><SectionHead id="try" eyebrow="Try it now" title="Check a plot in 30 seconds"><Pill to="/tools/building-envelope" kind="secondary" arrow>Open Building Envelope Checker</Pill></SectionHead><TryPlot /></section>
        <ClauseCard />
      </main>
      <section className="panel mx-3 mt-16 rounded-[32px] px-5 py-10 text-[#fff] sm:mx-4 sm:mt-24 sm:px-12 sm:py-14" aria-labelledby="basis">
        <SectionHead id="basis" dark eyebrow="What the numbers rest on" title="Every answer shows its clause"><Pill to="/library" kind="dark" arrow>Browse the rules library</Pill></SectionHead>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{BASIS.map((b) => <li key={b.title} className="flex flex-col items-start rounded-[24px] bg-raised p-5"><b.icon size={21} strokeWidth={1.75} /><h3 className="head-3 mt-3">{b.title}</h3><p className="mb-4 mt-2 text-[13px] leading-[18px] text-white/65">{b.text}</p><span className="mt-auto"><ClauseRef>{b.ref}</ClauseRef></span></li>)}</ul>
      </section>
      <Footer /><BottomBar />
    </>
  );
}
