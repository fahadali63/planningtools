import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { toolById, stageById } from '../data/tools';
import { useSettings } from '../store/settings';
import { HoverHeading, Reveal } from './motion';

/**
 * Standard tool layout, top to bottom in working order: what it does, inputs, result.
 * Desktop: inputs in a sticky left column, the result takes the rest.
 */
export function ToolPage({ id, intro, inputs, result, onReset, wide = false, below, summary }: { id: string; intro: ReactNode; inputs: ReactNode; result: ReactNode; onReset?: () => void; wide?: boolean; below?: ReactNode; /** Phone only: the result headline, shown above the inputs. */ summary?: ReactNode }) {
  const tool = toolById(id)!;
  const stage = stageById(tool.stage);
  const pushRecent = useSettings((s) => s.pushRecent);
  useEffect(() => { pushRecent(id); document.title = `${tool.name} · FPro`; }, [id, pushRecent, tool.name]);
  return (
    <Reveal className="mx-auto max-w-[1360px]">
      <header className={`max-w-3xl ${summary ? 'mb-4' : 'mb-6 sm:mb-8'}`}>
        <nav className="no-print mb-3 flex items-center gap-2 text-xs text-slate-500" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-navy-950">Overview</Link>
          <span aria-hidden className="text-slate-300">/</span>
          <span><span className="font-mono">{stage.step}</span> {stage.title}</span>
        </nav>
        <HoverHeading text={tool.name} className="text-[26px] leading-[1.15] text-navy-950 sm:text-[40px] sm:leading-[1.1]" />
        {!summary && <div className="mt-3 text-[15px] leading-6 text-slate-600">{intro}</div>}
      </header>
      {summary && <div className="mb-3">{summary}</div>}
      <div className={`grid items-start ${summary ? 'gap-3' : 'gap-6'} ${wide || !inputs ? '' : 'lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:gap-8'}`}>
        {inputs && <section className="no-print rounded-2xl border border-navy-950/[0.08] bg-white p-5 lg:sticky lg:top-6">
          {!summary && <div className="mb-5 flex h-6 items-center">
            <h2 className="text-sm font-medium text-navy-950">Inputs</h2>
            {onReset && (
              <button type="button" onClick={onReset} className="ml-auto inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-navy-950">
                <RotateCcw size={13} strokeWidth={1.5} /> Reset
              </button>
            )}
          </div>}
          <div className={summary ? 'space-y-4' : 'space-y-5'}>{inputs}</div>
        </section>}
        <div className="min-w-0">{result}</div>
      </div>
      {below}
    </Reveal>
  );
}

/** Group of related inputs with a small label. */
export function FieldGroup({ title, children, cols = 2 }: { title?: string; children: ReactNode; cols?: 1 | 2 | 3 }) {
  return (
    <fieldset className="space-y-3">
      {title && <legend className="mb-2 text-xs text-slate-500">{title}</legend>}
      <div className={`grid gap-3 ${cols === 1 ? '' : cols === 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}>{children}</div>
    </fieldset>
  );
}
