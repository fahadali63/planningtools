import { createContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import { toolById, stageById, TOOLS } from '../data/tools';
import { useSettings } from '../store/settings';
import { searchTools } from '../lib/smartSearch';
import { PageHeader, WRAP } from './Shell';
import { ToolLink } from './ToolLink';

/** Where a ResultCard puts its parts: the figures go to the right column, the buttons go to the page header. */
export interface ToolSlots { id: string; name: string; aside: HTMLElement | null; actions: HTMLElement | null; split: boolean; register: () => void }
export const ToolContext = createContext<ToolSlots | null>(null);

function related(id: string) {
  const t = toolById(id)!;
  const hits = searchTools(`${t.name} ${t.keywords}`, 8).map((h) => h.tool).filter((x) => x.id !== id);
  const same = TOOLS.filter((x) => x.stage === t.stage && x.id !== id);
  return [...new Set([...hits, ...same])].slice(0, 3);
}

function NextTry({ id }: { id: string }) {
  const list = useMemo(() => related(id), [id]);
  return (
    <nav className="no-print" aria-label="Related tools">
      <p className="eyebrow mb-3 text-slate-500">Next, try</p>
      <ul className="space-y-3">
        {list.map((t) => (
          <li key={t.id}><ToolLink tool={t} className="flex min-h-[70px] items-center gap-3.5 rounded-[20px] bg-slate-100 px-3.5 py-3 transition-colors duration-150 hover:bg-slate-200">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white"><t.icon size={19} strokeWidth={1.75} /></span>
            <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold leading-5">{t.name}</span><span className="block text-[13px] leading-5 text-slate-600">{t.short}</span></span><ChevronRight size={17} strokeWidth={1.75} className="text-slate-500" /></ToolLink></li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Standard tool layout from the design. Left: inputs, drawing, formula and sources. Right: the result, which stays in view.
 * `wide` tools use the full width in one column. Tools without a ResultCard keep the inputs in a side column.
 */
export function ToolPage({ id, intro, inputs, result, onReset, wide = false, below }: { id: string; intro: ReactNode; inputs: ReactNode; result: ReactNode; onReset?: () => void; wide?: boolean; below?: ReactNode }) {
  const tool = toolById(id)!;
  const stage = stageById(tool.stage);
  const pushRecent = useSettings((s) => s.pushRecent);
  useEffect(() => { pushRecent(id); document.title = `${tool.name} · FPro Tools`; }, [id, pushRecent, tool.name]);

  const [aside, setAside] = useState<HTMLElement | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const cards = useRef(0);
  const [plain, setPlain] = useState(false);
  useLayoutEffect(() => { if (!cards.current) setPlain(true); }, []); // child effects run first, so a ResultCard has registered by now
  const split = !wide && !!inputs && !plain;
  const slots = useMemo<ToolSlots>(() => ({ id, name: tool.name, aside, actions, split, register: () => { cards.current++; } }), [id, tool.name, aside, actions, split]);

  const reset = onReset && <button type="button" onClick={onReset} className="no-print inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3 text-[13px] font-semibold text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-navy-950"><RotateCcw size={14} strokeWidth={1.75} /> Reset</button>;
  const inputCard = inputs && (
    <section className={`no-print rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7 ${split ? 'order-1' : ''}`} aria-labelledby="inputs">
      <div className="mb-5 flex items-start justify-between gap-3"><div><p className="eyebrow text-coral-text">Step 1</p><h2 id="inputs" className="head-3 mt-1.5">Your figures</h2></div>{reset}</div>
      <div className={split || wide ? 'space-y-6' : 'space-y-5'}>{inputs}</div>
    </section>
  );
  return (
    <ToolContext.Provider value={slots}>
      <PageHeader back={{ to: '/tools', label: 'All tools' }} crumb={<>{String(stage.step).padStart(2, '0')} · {stage.title}</>} title={tool.name} text={<>{tool.short}.</>} actions={<div ref={setActions} className="no-print" />} />
      <main className={`${WRAP} pb-16 pt-8 min-[1180px]:pt-12`}>
        <div className="mb-7 max-w-[860px] text-[15px] leading-6 text-slate-600">{intro}</div>
        {split ? (
          <div className="tool-grid grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] xl:gap-6 min-[1300px]:grid-cols-[minmax(0,1fr)_440px]">
            <div className="flex min-w-0 flex-col gap-5 max-lg:contents">{inputCard}<div className="order-3 min-w-0 space-y-5">{result}{below}</div></div>
            <aside className="order-2 min-w-0 space-y-6 lg:sticky lg:top-6"><div ref={setAside} className="space-y-3" /><div className="max-lg:hidden"><NextTry id={id} /></div></aside>
          </div>
        ) : inputs && !wide ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]"><div className="lg:sticky lg:top-6">{inputCard}</div><div className="min-w-0">{result}{below}</div></div>
        ) : (
          <div className="space-y-5">{inputCard}{!inputs && reset && <div className="flex justify-end">{reset}</div>}<div className="min-w-0">{result}{below}</div></div>
        )}
        <div className={`mt-12 ${split ? 'lg:hidden' : 'max-w-[640px]'}`}><NextTry id={id} /></div>
      </main>
    </ToolContext.Provider>
  );
}

/** Group of related inputs with a small label. */
export function FieldGroup({ title, children, cols = 2 }: { title?: string; children: ReactNode; cols?: 1 | 2 | 3 }) {
  return (
    <fieldset className="@container">
      {title && <legend className="mb-3 text-[15px] font-bold">{title}</legend>}
      <div className={`grid gap-x-5 gap-y-5 ${cols === 1 ? '@xl:grid-cols-2' : cols === 3 ? 'grid-cols-2 @xl:grid-cols-3' : '@md:grid-cols-2'}`}>{children}</div>
    </fieldset>
  );
}
