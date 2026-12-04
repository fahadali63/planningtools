import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Search } from 'lucide-react';
import { STAGES, TOOLS, toolsByStage, toolById } from '../data/tools';
import { useSettings } from '../store/settings';
import { CtaButton, Reveal } from '../components/motion';
import { Accordion } from '../components/Accordion';
import { PlotPlan } from '../components/PlotPlan';
import { Keycap } from '../components/Sidebar';
import { SourceBadge } from '../components/SourceBadge';
import { RULES, STANDARDS, DOCUMENTS } from '../data/library';
import { buildingEnvelope } from '../calc/rules';
import { ADVISORY } from '../components/ResultCard';

// The hero drawing is computed from the library, not drawn by hand.
const PLOT = { marla: 10, sqft: 2250, width: 35, road: 30 };
const ENV = buildingEnvelope(RULES, PLOT.sqft, PLOT.marla, PLOT.road, 'residential', 'approved_scheme');
const V = ENV.values;
const sideOneSide = V.side_note?.includes('one');
const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'];
const STEP_COUNT = WORDS[STAGES.length] ?? String(STAGES.length);

/** Phones: the workflow as folded steps, one open at a time. */
function PhoneSteps() {
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  return (
    <div className="rounded-2xl border border-navy-950/[0.08] bg-white px-3 sm:hidden">
      {STAGES.map((st, i) => {
        const tools = toolsByStage(st.id);
        const isOpen = open === st.id;
        return (
          <Accordion key={st.id} className={i === 0 ? 'border-t-0' : ''} title={st.title} open={isOpen}
            onToggle={() => { setOpen(isOpen ? null : st.id); setAll(false); }}
            lead={<span className="num w-[22px] shrink-0 font-mono text-xs text-slate-400">{String(st.step).padStart(2, '0')}</span>}
            badge={<span className="num text-[13px] text-slate-500">{tools.length}</span>}>
            <ul>
              {(isOpen && all ? tools : tools.slice(0, 3)).map((t) => (
                <li key={t.id}>
                  <Link to={`/tools/${t.id}`} className="flex min-h-11 items-center gap-3 text-sm text-navy-950">
                    <t.icon size={16} strokeWidth={1.5} className="shrink-0 text-slate-400" /> {t.name}
                  </Link>
                </li>
              ))}
            </ul>
            {tools.length > 3 && !(isOpen && all) && (
              <button type="button" onClick={() => setAll(true)} className="h-10 text-[13px] font-medium text-gold-700">Show all {tools.length}</button>
            )}
          </Accordion>
        );
      })}
    </div>
  );
}

export default function Home({ onSearch }: { onSearch: () => void }) {
  const nav = useNavigate();
  const recent = useSettings((s) => s.recent).map(toolById).filter(Boolean);
  const conflicts = [...RULES, ...STANDARDS].filter((r) => r.conflict).length;
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <Reveal className="mx-auto max-w-[1360px] space-y-16 lg:space-y-20">
      {/* Hero: what FPro does, one action, and a plot drawn from the rules */}
      <section className="overflow-hidden rounded-[20px] bg-navy-950 text-paper">
        <div className="grid items-center gap-5 px-5 py-6 sm:gap-10 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-6 lg:py-14 xl:px-14">
          <div className="max-w-xl">
            <h1 className="font-display text-[33px] font-medium leading-[1.1] sm:leading-[1.04] tracking-[-0.03em] sm:text-[56px] xl:text-[64px]">
              Planning numbers you can cite
            </h1>
            <p className="mt-3 text-[15px] leading-[22px] text-paper/70 sm:hidden">{TOOLS.length} calculators. Every bylaw value shows its clause and page.</p>
            <p className="mt-5 hidden max-w-[34rem] text-[17px] leading-7 text-paper/70 sm:block">
              {TOOLS.length} calculators for planners and planning students in Pakistan. Every bylaw value comes from the LDA and Punjab rules in your library, with its clause and page. Every formula is named.
            </p>
            <div className="mt-8 hidden flex-wrap items-center gap-3 sm:flex">
              <CtaButton size="lg" label="Check a plot" icon={ArrowUpRight} onClick={() => nav('/tools/building-envelope')} />
              <button type="button" onClick={onSearch} className="inline-flex h-12 items-center gap-2.5 rounded-[10px] px-4 text-[15px] text-paper/80 ring-1 ring-paper/15 transition-colors duration-150 hover:bg-white/[0.05] hover:text-paper">
                <Search size={16} strokeWidth={1.5} /> Search the rules
                <span className="ml-1 hidden gap-1 sm:flex"><Keycap dark>{isMac ? '⌘' : 'Ctrl'}</Keycap><Keycap dark>K</Keycap></span>
              </button>
            </div>
          </div>

          <figure className="mx-auto w-full max-w-[460px]">
            <PlotPlan theme="dark" animate className="mx-auto h-auto w-full max-w-[268px] sm:max-w-none"
              width={PLOT.width} depth={PLOT.sqft / PLOT.width} road={PLOT.road}
              front={V.building_line_ft ?? null} rear={V.rear_ft ?? null}
              sideLeft={sideOneSide ? 0 : V.side_ft ?? null} sideRight={V.side_ft ?? null}
              coveragePct={typeof V.max_coverage_pct === 'number' ? V.max_coverage_pct : null}
              setbackRef={ENV.setbackRule ? `§ ${ENV.setbackRule.clause} · p ${ENV.setbackRule.page}` : undefined}
              coverageRef={ENV.envelopeRule ? `§ ${ENV.envelopeRule.clause} · p ${ENV.envelopeRule.page}` : undefined} />
            <figcaption className="mt-2 grid grid-cols-3 border-t border-paper/10 pt-4">
              {[['Height', `${V.max_height_ft} ft`], ['FAR', `1 : ${V.max_far}`], ['Coverage', `${V.max_coverage_pct}%`]].map(([k, v]) => (
                <div key={k}>
                  <div className="text-xs text-paper/50">{k}</div>
                  <div className="num mt-1 text-xl font-medium">{v}</div>
                </div>
              ))}
              <p className="col-span-3 mt-4 font-mono text-[11px] leading-4 text-paper/45">
                {PLOT.marla} marla house · approved scheme · {PLOT.road} ft road · LDA Building and Zoning Regulations 2019
              </p>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Phones: the main action sits at thumb height, under the drawing */}
      <div className="!mt-3 flex gap-2 sm:hidden">
        <CtaButton size="lg" label="Check a plot" icon={ArrowUpRight} onClick={() => nav('/tools/building-envelope')} className="flex-1 justify-center" />
        <button type="button" onClick={onSearch} aria-label="Search the rules" className="grid h-12 w-14 shrink-0 place-items-center rounded-[10px] bg-white text-navy-950 ring-1 ring-navy-950/[0.14] transition-transform duration-150 active:scale-[0.97]"><Search size={19} strokeWidth={1.5} /></button>
      </div>

      {recent.length > 0 && (
        <section aria-labelledby="recent">
          <h2 id="recent" className="mb-3 text-sm text-slate-500">Continue</h2>
          <ul className="flex flex-wrap gap-2">
            {recent.map((t) => t && (
              <li key={t.id}>
                <Link to={`/tools/${t.id}`} className="inline-flex h-9 items-center gap-2 rounded-[10px] bg-white px-3 text-sm text-navy-950 ring-1 ring-navy-950/[0.08] transition-colors duration-150 hover:ring-navy-950/20">
                  <t.icon size={16} strokeWidth={1.5} className="text-slate-400" /> {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Workflow index, in the order a project runs */}
      <section aria-labelledby="workflow">
        <div className="mb-4 max-w-2xl sm:mb-6">
          <h2 id="workflow" className="font-display text-[26px] font-medium leading-tight tracking-[-0.02em] text-navy-950 sm:text-[32px]">{STEP_COUNT} steps, in the order a project runs</h2>
          <p className="mt-2 text-sm text-slate-600 sm:hidden">{TOOLS.length} tools. Open a step to see its tools.</p>
          <p className="mt-2 hidden text-[15px] leading-6 text-slate-600 sm:block">From reading the rules to paying for the scheme. Each tool shows its inputs, result, method, source and assumptions.</p>
        </div>
        <PhoneSteps />
        <ol className="hidden border-t border-navy-950/[0.1] sm:block">
          {STAGES.map((st) => (
            <li key={st.id} className="grid gap-x-10 gap-y-3 border-b border-navy-950/[0.1] py-6 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
              <div className="flex gap-4">
                <span className="num w-6 shrink-0 pt-0.5 font-mono text-sm text-slate-400">{String(st.step).padStart(2, '0')}</span>
                <div>
                  <h3 className="text-[17px] font-medium text-navy-950">{st.title}</h3>
                  <p className="mt-1 text-sm leading-5 text-slate-500">{st.hint}</p>
                </div>
              </div>
              <ul className="grid gap-x-8 pl-10 sm:grid-cols-2 md:pl-0">
                {toolsByStage(st.id).map((t) => (
                  <li key={t.id}>
                    <Link to={`/tools/${t.id}`} className="group flex min-h-10 items-center gap-3 rounded-lg py-1.5 pr-2 text-sm transition-colors duration-150">
                      <t.icon size={16} strokeWidth={1.5} className="shrink-0 text-slate-400 transition-colors duration-150 group-hover:text-navy-950" />
                      <span className="min-w-0">
                        <span className="block text-navy-950 underline-offset-4 group-hover:underline">{t.name}</span>
                        <span className="block truncate text-xs text-slate-500">{t.short}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      {/* What the numbers rest on */}
      <section aria-labelledby="library" className="grid gap-10 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        <div>
          <h2 id="library" className="font-display text-[28px] font-medium leading-tight tracking-[-0.02em] text-navy-950">What the numbers rest on</h2>
          <p className="mt-2 text-[15px] leading-6 text-slate-600">Read from {DOCUMENTS.length} documents in your library. Where two documents disagree, both values are kept and flagged.</p>
          <Link to="/library" className="mt-4 inline-flex h-9 items-center gap-1.5 text-sm text-navy-950 underline underline-offset-4">Open the rules library <ArrowUpRight size={14} strokeWidth={1.5} /></Link>
        </div>
        <div>
          <dl className="grid grid-cols-3 border-y border-navy-950/[0.1] py-6">
            {[['Rules', RULES.length], ['Standards', STANDARDS.length], ['Conflicts flagged', conflicts]].map(([k, v]) => (
              <div key={k as string}>
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="num mt-1 font-display text-[32px] font-medium leading-none text-navy-950 sm:text-[40px]">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6">
            <Accordion title="How sources are marked on every result">
              <ul className="space-y-2">
                <li><SourceBadge source={{ kind: 'library', text: 'a value from a library PDF, with document, clause, page and a short quote' }} /></li>
                <li><SourceBadge source={{ kind: 'formula', text: 'a textbook method such as Webster, Manning, Rational or Yamane' }} /></li>
                <li><SourceBadge source={{ kind: 'typical', text: 'an editable default that is not a regulation, changed in Settings' }} /></li>
                <li><SourceBadge source={{ kind: 'missing', text: 'the library has no value; the field waits for yours' }} /></li>
              </ul>
            </Accordion>
            <Accordion title={`Documents read (${DOCUMENTS.length})`}>
              <ul className="space-y-1">{DOCUMENTS.map((d) => <li key={d}>{d}</li>)}</ul>
            </Accordion>
            <Accordion title="Shortcuts">
              <p><Keycap>{isMac ? '⌘' : 'Ctrl'}</Keycap> <Keycap>K</Keycap> opens quick actions: jump to a tool, switch feet and metres, change the marla size, print. Inputs save on this device as you type; Reset on a tool clears them.</p>
            </Accordion>
          </div>
        </div>
      </section>

      <p className="border-t border-navy-950/[0.08] pt-5 text-xs text-slate-500">{ADVISORY}</p>
    </Reveal>
  );
}
