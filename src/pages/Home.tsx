import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Check, ChevronRight, Copy, LayoutGrid, List, MessageSquarePlus, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { STAGES, TOOLS, toolsByStage, toolById } from '../data/tools';
import { useSettings } from '../store/settings';
import { usePersisted } from '../lib/storage';
import { copyText } from '../lib/export';
import { CtaButton, Reveal } from '../components/motion';
import { ClauseCard } from '../components/ClauseCard';
import { Accordion } from '../components/Accordion';
import { PlotPlan } from '../components/PlotPlan';
import { Keycap } from '../components/Sidebar';
import { SourceBadge } from '../components/SourceBadge';
import { RULES, STANDARDS, DOCUMENTS } from '../data/library';
import { buildingEnvelope } from '../calc/rules';
import { ADVISORY } from '../components/ResultCard';

// Every figure on this page is read from the library or from this browser. Nothing is sample data.
const ROAD = 30;
const SIZES = [3, 5, 7, 10, 15, 20, 40];
const ROWS = SIZES.map((marla) => {
  const env = buildingEnvelope(RULES, marla * 225, marla, ROAD, 'residential', 'approved_scheme');
  const v = env.values;
  return { marla, env, v, coverage: Number(v.max_coverage_pct), far: Number(v.max_far), height: Number(v.max_height_ft) };
});
const TOP = { far: Math.max(...ROWS.map((r) => r.far)), height: Math.max(...ROWS.map((r) => r.height)) };
const CONFLICTS = [...RULES, ...STANDARDS].filter((r) => r.conflict).length;
const START = ['building-envelope', 'land-converter'];
const sizeName = (m: number) => (m >= 20 ? `${m / 20} kanal` : `${m} marla`);

const CARD = 'rounded-3xl bg-white p-6';
const DARK = 'lead rounded-3xl p-6 text-white';
const H2 = 'text-[17px] font-medium text-navy-950';
const ROUND = 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-navy-950 transition-colors duration-150 hover:bg-slate-100';

/** Progress ring. `value` is 0 to 1. */
function Ring({ value, size = 36, stroke = 3, track = 'color-mix(in srgb, var(--color-navy-950) 12%, transparent)', color = 'var(--color-navy-950)', children }: { value: number; size?: number; stroke?: number; track?: string; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        {value > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * Math.min(1, value)} ${c}`} />}
      </svg>
      <span className="num relative text-[11px]">{children}</span>
    </span>
  );
}

/** Smooth line that never overshoots the points: horizontal tangents at every value. */
const curve = (p: [number, number][]) => p.map(([x, y], i) => {
  if (!i) return `M${x},${y}`;
  const [px, py] = p[i - 1], m = (px + x) / 2;
  return `C${m},${py} ${m},${y} ${x},${y}`;
}).join(' ');

function CoverageCard({ sel, onSelect }: { sel: number; onSelect: (i: number) => void }) {
  const W = 360, H = 150, X = (i: number) => 20 + (i * (W - 40)) / (SIZES.length - 1), Y = (v: number) => H - 4 - (v / 100) * (H - 34);
  const covered = ROWS.map((r, i) => [X(i), Y(r.coverage)] as [number, number]);
  const open = ROWS.map((r, i) => [X(i), Y(100 - r.coverage)] as [number, number]);
  const [x, y] = covered[sel];
  return (
    <section className="flex flex-col rounded-3xl border border-white bg-white/40 p-6" aria-labelledby="coverage">
      <h2 id="coverage" className={H2}>Coverage by plot size</h2>
      <div className="mt-2 flex gap-4 text-[13px] text-slate-700">
        <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-navy-950" />May be covered</span>
        <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-gold-500" />Stays open</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label={ROWS.map((r) => `${sizeName(r.marla)}: ${r.coverage}% covered`).join(', ')}>
        {[25, 50, 75].map((g) => <line key={g} x1={20} x2={W - 20} y1={Y(g)} y2={Y(g)} stroke="rgba(28,28,30,0.1)" />)}
        <line x1={20} x2={W - 20} y1={Y(0)} y2={Y(0)} stroke="#1c1c1e" strokeWidth={1.5} />
        <path d={curve(open)} fill="none" stroke="#8a8a90" strokeWidth={1.75} />
        <path d={curve(covered)} fill="none" stroke="#1c1c1e" strokeWidth={2} />
        <line x1={x} x2={x} y1={y} y2={Y(0)} stroke="#1c1c1e" strokeDasharray="2 3" />
        <circle cx={x} cy={y} r={4} fill="#1c1c1e" stroke="#fff" strokeWidth={2} />
        <rect x={x - 20} y={y - 29} width={40} height={20} rx={6} fill="#1c1c1e" />
        <text x={x} y={y - 15} textAnchor="middle" fontSize={11} fontWeight={500} fill="#fff">{ROWS[sel].coverage}%</text>
      </svg>
      <div className="mt-2 flex justify-between" role="group" aria-label="Plot size in marla">
        {SIZES.map((m, i) => (
          <button key={m} type="button" aria-pressed={i === sel} aria-label={sizeName(m)} onClick={() => onSelect(i)}
            className={`num h-9 w-9 rounded-full text-[13px] transition-colors duration-150 ${i === sel ? 'bg-navy-950 font-medium text-white' : 'text-slate-700 hover:bg-white'}`}>{m}</button>
        ))}
      </div>
      <p className="mt-auto pt-2 text-xs text-slate-600">Plot size in marla · residential, approved scheme</p>
    </section>
  );
}

function LimitsCard({ sel }: { sel: number }) {
  const nav = useNavigate();
  const [copied, setCopied] = useState(false);
  const r = ROWS[sel];
  const ref = r.env.envelopeRule ? `§ ${r.env.envelopeRule.clause} · p ${r.env.envelopeRule.page}` : '';
  // Coverage is a share of the plot; height and FAR are a share of the highest limit in the same table.
  const rings = [
    { k: 'Coverage', v: `${r.coverage}%`, f: r.coverage / 100, c: 'var(--color-navy-950)' },
    { k: 'Height', v: `${r.height} ft`, f: r.height / TOP.height, c: 'var(--color-slate-500)' },
    { k: 'FAR', v: `1 : ${r.far}`, f: r.far / TOP.far, c: 'var(--color-gold-400)' },
  ];
  const copy = async () => {
    setCopied(await copyText(`${sizeName(r.marla)} house, approved scheme, ${ROAD} ft road\n${rings.map((x) => `${x.k}: ${x.v}`).join('\n')}\nLDA Building and Zoning Regulations 2019 ${ref}\n${ADVISORY}`));
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <section className={`${CARD} flex flex-col`} aria-labelledby="limits" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3"><h2 id="limits" className={H2}>{sizeName(r.marla)} house</h2><span className="ref">{ref}</span></div>
      <p className="mt-1 text-[13px] text-slate-600">Limits on a {ROAD} ft road</p>
      <div className="my-auto flex items-center justify-between gap-4 py-5">
        <dl className="space-y-3">
          {rings.map((x) => (
            <div key={x.k} className="flex items-center gap-2.5 text-sm"><i className="h-2 w-2 rounded-full" style={{ background: x.c }} /><dt className="w-16 text-slate-600">{x.k}</dt><dd className="num whitespace-nowrap font-medium">{x.v}</dd></div>
          ))}
        </dl>
        <Ring value={rings[0].f} size={128} stroke={6} color={rings[0].c}>
          <Ring value={rings[1].f} size={106} stroke={6} color={rings[1].c}>
            <Ring value={rings[2].f} size={84} stroke={6} color={rings[2].c}><span className="text-xl font-medium">{r.coverage}%</span></Ring>
          </Ring>
        </Ring>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={copy} aria-label={copied ? 'Copied' : 'Copy these limits'} title="Copy these limits" className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-navy-950 px-3 text-sm text-white transition-colors duration-150 hover:bg-navy-700">{copied ? <><Check size={16} strokeWidth={1.5} /> Copied</> : <Copy size={16} strokeWidth={1.5} />}</button>
        <button type="button" onClick={() => nav('/tools/building-envelope')} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-navy-950 text-sm font-medium transition-colors duration-150 hover:bg-slate-100">{copied ? 'Check yours' : 'Check your own plot'} <ArrowUpRight size={16} strokeWidth={1.5} /></button>
      </div>
    </section>
  );
}

/** The workflow as a checklist, ticked by the planner and kept in this browser. */
function ProjectSteps() {
  const [done, setDone] = usePersisted<string[]>('home-steps', []);
  const [all, setAll] = useState(false);
  const firstOpen = STAGES.findIndex((s) => !done.includes(s.id));
  const from = Math.min(Math.max(0, (firstOpen < 0 ? STAGES.length : firstOpen) - 1), STAGES.length - 4);
  const shown = all ? STAGES : STAGES.slice(from, from + 4);
  return (
    <section className={CARD} aria-labelledby="steps">
      <div className="flex items-center justify-between">
        <h2 id="steps" className={H2}>Project steps</h2>
        <Ring value={done.length / STAGES.length}>{done.length}/{STAGES.length}</Ring>
      </div>
      <ul className="mt-2">
        {shown.map((s) => {
          const on = done.includes(s.id);
          return (
            <li key={s.id}>
              <label className={`flex min-h-10 cursor-pointer items-center gap-3 text-[15px] ${on ? 'text-navy-950' : 'text-slate-600'}`}>
                <input type="checkbox" checked={on} onChange={() => setDone(on ? done.filter((d) => d !== s.id) : [...done, s.id])} className="h-[18px] w-[18px] accent-navy-950" />
                {s.title}
              </label>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={() => setAll(!all)} className="mt-1 h-8 text-[13px] font-medium text-navy-950 underline-offset-4 hover:underline">{all ? 'Show fewer' : `Show all ${STAGES.length}`}</button>
    </section>
  );
}

function StageCard({ id }: { id: string }) {
  const [all, setAll] = useState(false);
  const st = STAGES.find((s) => s.id === id)!;
  const tools = toolsByStage(id);
  return (
    <li className={`${DARK} flex flex-col`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-medium">{st.title}</h3>
          <p className="mt-1 text-[13px] leading-5 text-white/65">{st.hint}</p>
        </div>
        <Ring value={st.step / STAGES.length} track="rgba(255,255,255,0.18)" color="#fff">{st.step}</Ring>
      </div>
      <ul className="mt-4">
        {(all ? tools : tools.slice(0, 4)).map((t) => (
          <li key={t.id}>
            <Link to={`/tools/${t.id}`} className="-mx-2 flex min-h-9 items-center gap-2.5 rounded-xl px-2 text-sm text-white/90 transition-colors duration-150 hover:bg-white/10 focus-visible:outline-white">
              <t.icon size={16} strokeWidth={1.5} className="shrink-0 text-white/55" /><span className="truncate">{t.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      {tools.length > 4 && <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="mt-auto self-start pt-3 text-[13px] text-white/65 hover:text-white focus-visible:outline-white">{all ? 'Show fewer' : `Show all ${tools.length}`}</button>}
    </li>
  );
}

const ruleRef = (r?: { clause: string; page: number | string | null }) => (r ? `§ ${r.clause} · p ${r.page}` : undefined);

export default function Home({ onSearch }: { onSearch: () => void }) {
  const nav = useNavigate();
  const recent = useSettings((s) => s.recent).map(toolById).filter((t) => t !== undefined);
  const [sel, setSel] = useState(SIZES.indexOf(10));
  const [view, setView] = usePersisted<'grid' | 'list'>('home-view', 'grid');
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  const cards = (recent.length ? recent : START.map(toolById).filter((t) => t !== undefined)).slice(0, 2);
  const row = ROWS[sel], V = row.v;
  const oneSide = V.side_note?.includes('one');
  const sqft = row.marla * 225;
  // The drawing needs a shape: it keeps the proportions of a 35 ft wide 10 marla plot at every size.
  const width = Math.round(35 * Math.sqrt(sqft / 2250));

  return (
    <Reveal className="mx-auto max-w-[1440px] space-y-5">
      <header className="flex flex-wrap items-center gap-3 pb-1">
        <h1 className="mr-auto text-[28px] font-medium tracking-[-0.01em] text-navy-950 sm:text-[32px]">Planning overview</h1>
        <CtaButton label="Check a plot" icon={Plus} onClick={() => nav('/tools/building-envelope')} className="!h-11 !px-6" />
        <button type="button" onClick={onSearch} className={ROUND} aria-label="Search tools and rules" title="Search"><Search size={18} strokeWidth={1.5} /></button>
        <Link to="/suggestions" className={`${ROUND} max-sm:hidden`} aria-label="Suggestions" title="Suggestions"><MessageSquarePlus size={18} strokeWidth={1.5} /></Link>
        <Link to="/settings" className={`${ROUND} max-sm:hidden`} aria-label="Settings" title="Settings"><SlidersHorizontal size={18} strokeWidth={1.5} /></Link>
      </header>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <section className={`${DARK} flex flex-col md:max-xl:col-span-2`} aria-labelledby="toolkit">
          <h2 id="toolkit" className="text-[17px] font-medium">Toolkit</h2>
          <div className="my-6 flex items-center gap-6">
            <p className="flex items-center gap-3"><span className="num text-[40px] font-medium leading-none">{TOOLS.length}</span><span className="text-[13px] leading-4 text-white/65">offline<br />tools</span></p>
            <p className="flex items-center gap-3 border-l border-white/15 pl-6"><span className="num text-[40px] font-medium leading-none">{CONFLICTS}</span><span className="text-[13px] leading-4 text-white/65">conflicts<br />flagged</span></p>
          </div>
          <dl className="mt-auto grid grid-cols-3 gap-3">
            {([['Rules', RULES.length, 'lead-tile bg-[#c9c9cc]'], ['Standards', STANDARDS.length, 'lead-tile bg-[#e2e2e4]'], ['Documents', DOCUMENTS.length, 'lead-tile bg-white']] as const).map(([k, v, bg]) => (
              <div key={k} className={`flex flex-col-reverse items-center rounded-2xl px-2 py-5 text-navy-950 ${bg}`}>
                <dt className="mt-1 text-[13px]">{k}</dt><dd className="num text-[28px] font-medium leading-none">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <CoverageCard sel={sel} onSelect={setSel} />
        <LimitsCard sel={sel} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <ProjectSteps />
        <section className="xl:col-span-2" aria-labelledby="continue">
          <div className="flex h-11 items-center justify-between">
            <h2 id="continue" className={H2}>{recent.length ? 'Continue' : 'Start here'}</h2>
            <Link to="/library" className="inline-flex items-center gap-1 text-[13px] text-navy-950 underline-offset-4 hover:underline">Open rules library <ChevronRight size={14} strokeWidth={1.5} /></Link>
          </div>
          <div className="mt-2 grid gap-5 sm:grid-cols-3">
            {cards.map((t, i) => (
              <Link key={t.id} to={`/tools/${t.id}`} className={`relative flex min-h-[184px] flex-col overflow-hidden rounded-3xl bg-white p-5 transition-transform duration-200 ease-[var(--ease-out)] ${i === 0 ? 'sm:rotate-2 sm:hover:rotate-0' : ''}`}>
                <t.icon size={24} strokeWidth={1.5} />
                <span className="mt-4 text-[17px] leading-6 text-navy-950">{t.name}</span>
                <span className="mt-auto line-clamp-2 pr-12 pt-3 text-xs leading-4 text-slate-500">{t.short}</span>
                <span className={`absolute bottom-0 right-0 grid h-12 w-12 place-items-center rounded-tl-2xl ${i === 0 ? 'bg-navy-950 text-white' : 'text-navy-950'}`}><ArrowUpRight size={18} strokeWidth={1.5} /></span>
              </Link>
            ))}
            <button type="button" onClick={onSearch} className="flex min-h-[184px] flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-navy-950/60 text-[15px] text-navy-950 transition-colors duration-150 hover:bg-white/50">
              <span className="flex items-center gap-2"><Plus size={18} strokeWidth={1.5} /> Find a tool</span>
              <span className="hidden gap-1 sm:flex"><Keycap>{isMac ? '⌘' : 'Ctrl'}</Keycap><Keycap>K</Keycap></span>
            </button>
          </div>
        </section>
      </div>

      <ClauseCard />

      <section aria-labelledby="workflow" className="pt-3">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="workflow" className={H2}>Workflow</h2>
          <div className="flex gap-1" role="group" aria-label="Layout">
            {([['grid', LayoutGrid, 'Cards'], ['list', List, 'List']] as const).map(([v, Icon, name]) => (
              <button key={v} type="button" aria-pressed={view === v} aria-label={name} title={name} onClick={() => setView(v)} className={`grid h-9 w-9 place-items-center rounded-xl transition-colors duration-150 ${view === v ? 'bg-white text-navy-950' : 'text-slate-600 hover:bg-white/50'}`}><Icon size={18} strokeWidth={1.5} /></button>
            ))}
          </div>
        </div>
        {view === 'grid' ? (
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{STAGES.map((s) => <StageCard key={s.id} id={s.id} />)}</ul>
        ) : (
          <div className={`${CARD} !py-2`}>
            {STAGES.map((s, i) => (
              <Accordion key={s.id} className={i === 0 ? 'border-t-0' : ''} title={s.title} lead={<span className="num w-[22px] text-[13px] text-slate-500">{s.step}</span>} badge={<span className="num text-[13px] text-slate-500">{toolsByStage(s.id).length}</span>}>
                <ul className="grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
                  {toolsByStage(s.id).map((t) => <li key={t.id}><Link to={`/tools/${t.id}`} className="flex min-h-10 items-center gap-2.5 text-navy-950 underline-offset-4 hover:underline"><t.icon size={16} strokeWidth={1.5} className="shrink-0 text-slate-500" />{t.name}</Link></li>)}
                </ul>
              </Accordion>
            ))}
          </div>
        )}
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-3">
        <figure className={CARD}>
          <figcaption className="flex items-baseline justify-between gap-3"><span className={H2}>Buildable area</span><span className="text-[13px] text-slate-600">{sizeName(row.marla)}, example shape</span></figcaption>
          <PlotPlan theme="light" className="mx-auto mt-3 h-auto w-full max-w-[340px]" width={width} depth={sqft / width} road={ROAD}
            front={V.building_line_ft ?? null} rear={V.rear_ft ?? null} sideLeft={oneSide ? 0 : V.side_ft ?? null} sideRight={V.side_ft ?? null}
            coveragePct={row.coverage} setbackRef={ruleRef(row.env.setbackRule)} coverageRef={ruleRef(row.env.envelopeRule)} />
        </figure>
        <section className={`${CARD} xl:col-span-2`} aria-labelledby="library">
          <h2 id="library" className={H2}>What the numbers rest on</h2>
          <p className="mb-4 mt-1 max-w-2xl text-sm leading-6 text-slate-600">Read from {DOCUMENTS.length} documents in your library. Where two documents disagree, both values are kept and flagged.</p>
          <Accordion title="How sources are marked on every result" defaultOpen>
            <ul className="space-y-2">
              <li><SourceBadge source={{ kind: 'library', text: 'a value from a library PDF, with document, clause, page and a short quote' }} /></li>
              <li><SourceBadge source={{ kind: 'formula', text: 'a textbook method such as Webster, Manning, Rational or Yamane' }} /></li>
              <li><SourceBadge source={{ kind: 'typical', text: 'an editable default that is not a regulation, changed in Settings' }} /></li>
              <li><SourceBadge source={{ kind: 'missing', text: 'the library has no value; the field waits for yours' }} /></li>
            </ul>
          </Accordion>
          <Accordion title={`Documents read (${DOCUMENTS.length})`}><ul className="space-y-1">{DOCUMENTS.map((d) => <li key={d}>{d}</li>)}</ul></Accordion>
          <Accordion title="Shortcuts">
            <p><Keycap>{isMac ? '⌘' : 'Ctrl'}</Keycap> <Keycap>K</Keycap> opens quick actions: jump to a tool, switch feet and metres, change the marla size, print. Inputs save on this device as you type; Reset on a tool clears them.</p>
          </Accordion>
        </section>
      </div>

      <p className="pt-2 text-xs text-slate-600">{ADVISORY}</p>
    </Reveal>
  );
}
