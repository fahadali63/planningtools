import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Wifi } from 'lucide-react';
import { STAGES, TOOLS, toolsByStage } from '../data/tools';
import { ToolLink } from '../components/ToolLink';
import { BottomBar, Footer, Notch, SearchBar, WRAP } from '../components/Shell';
import { Chip, Pill } from '../components/ui';

/** All tools, grouped by stage. The address keeps the chosen stage (/tools#land). */
export default function Tools() {
  const { hash } = useLocation();
  const nav = useNavigate();
  const stage = STAGES.some((s) => s.id === hash.slice(1)) ? hash.slice(1) : '';
  const [open, setOpen] = useState(stage || STAGES[0].id);
  useEffect(() => { document.title = 'All tools · FPro Tools'; }, []);
  useEffect(() => { if (stage) setOpen(stage); }, [stage]);
  return (
    <>
      <Notch>
        <svg aria-hidden className="absolute right-0 top-0 hidden h-full w-[370px] lg:block" viewBox="0 0 370 330" preserveAspectRatio="xMinYMin slice">
          {Array.from({ length: 25 }, (_, i) => { const x = (i % 5) * 72, y = 14 + Math.floor(i / 5) * 78; return i === 7 ? <rect key={i} x={x} y={y} width={64} height={70} fill="#F25C54" /> : <rect key={i} x={x + 0.5} y={y + 0.5} width={64} height={70} fill="none" stroke="#fff" strokeOpacity={0.12} />; })}
        </svg>
        <div className="relative px-5 pb-8 pt-6 sm:px-8 min-[1180px]:px-12 min-[1180px]:pb-14 min-[1180px]:pt-9"><p className="eyebrow text-[#ff8a83]">All tools · {TOOLS.length}</p><h1 className="h-l mb-6 mt-3">Find the right tool</h1><div className="max-w-[720px]"><SearchBar accent /></div></div>
      </Notch>
      <main className={`${WRAP} pt-6 sm:pt-10`}>
        <div className="hidden flex-wrap gap-2 sm:flex" role="group" aria-label="Show one stage">
          <Chip active={!stage} count={TOOLS.length} onClick={() => nav('/tools', { replace: true })}>All</Chip>
          {STAGES.map((s) => <Chip key={s.id} active={stage === s.id} count={toolsByStage(s.id).length} onClick={() => nav(`/tools#${s.id}`, { replace: true })}>{s.title}</Chip>)}
        </div>
        <div className="sm:mt-12 sm:space-y-14">
          {STAGES.map((s) => {
            const tools = toolsByStage(s.id), on = open === s.id;
            return (
              <section key={s.id} aria-labelledby={`st-${s.id}`} className={`max-sm:border-b max-sm:border-slate-200 ${stage && stage !== s.id ? 'sm:hidden' : ''}`}>
                <button type="button" onClick={() => setOpen(on ? '' : s.id)} aria-expanded={on} className="flex w-full items-center gap-4 py-4 text-left sm:pointer-events-none sm:mb-5 sm:py-0" tabIndex={0}>
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[14px] sm:bg-navy-950 sm:text-white ${on ? 'max-sm:bg-coral max-sm:text-[#fff]' : 'max-sm:bg-slate-100'}`}><s.icon size={20} strokeWidth={1.75} /></span>
                  <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2.5"><span className="font-mono text-xs text-coral-text">{String(s.step).padStart(2, '0')}</span><span id={`st-${s.id}`} role="heading" aria-level={2} className="text-[19px] font-bold tracking-[-0.02em] sm:text-[28px] sm:leading-[34px]">{s.title}</span></span><span className="block text-[13px] leading-5 text-slate-600">{s.hint}</span></span>
                  <span className="text-[13px] text-slate-600">{tools.length}<span className="hidden sm:inline"> tools</span></span><ChevronDown size={18} strokeWidth={1.75} className={`text-slate-500 transition-transform duration-200 sm:hidden ${on ? 'rotate-180' : ''}`} />
                </button>
                <ul className={`gap-3.5 pb-5 max-sm:space-y-2.5 sm:grid sm:grid-cols-2 sm:pb-0 lg:grid-cols-3 xl:grid-cols-4 ${on ? '' : 'max-sm:hidden'}`}>
                  {tools.map((t) => (
                    <li key={t.id}><ToolLink tool={t} className="group flex h-full min-h-[84px] items-center gap-3.5 rounded-[20px] border border-transparent bg-slate-100 px-4 py-3.5 transition-colors duration-150 hover:border-coral hover:bg-white">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white transition-colors duration-150 group-hover:bg-coral group-hover:text-[#fff]"><t.icon size={19} strokeWidth={1.75} /></span>
                      <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold leading-5">{t.name}</span><span className="mt-0.5 block text-[13px] leading-[18px] text-slate-600">{t.short}</span>{t.online && <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-warn"><Wifi size={12} strokeWidth={2} />Needs internet</span>}</span>
                      <ChevronRight size={16} strokeWidth={1.75} className="shrink-0 text-slate-500" />
                    </ToolLink></li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-8"><p className="text-[15px] text-slate-600">Can't find it? Tell us what you need and we'll look at building it.</p><Pill to="/suggestions" kind="accent" arrow>Suggest a tool</Pill></div>
      </main>
      <Footer /><BottomBar />
    </>
  );
}
