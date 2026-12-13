import { useState } from 'react';
import { Shuffle } from 'lucide-react';
import { RULES } from '../data/library';

/** One clause a day from the library, with its exact words and page. "Another" steps through the rest. */
export function ClauseCard() {
  const [i, setI] = useState(() => Math.floor(Date.now() / 864e5) * 37 % RULES.length);
  const r = RULES[i];
  return (
    <section className="rounded-3xl bg-white p-6" aria-labelledby="clause">
      <div className="flex items-center justify-between gap-3">
        <h2 id="clause" className="text-[17px] font-medium text-navy-950">Clause of the day</h2>
        <button type="button" onClick={() => setI((i + 37) % RULES.length)} className="inline-flex h-9 items-center gap-2 rounded-full border border-navy-950/[0.14] px-4 text-[13px] text-navy-950 transition-colors duration-150 hover:bg-slate-100"><Shuffle size={16} strokeWidth={1.5} /> Another</button>
      </div>
      <div aria-live="polite" className="mt-4 grid gap-x-8 gap-y-4 md:grid-cols-2">
        <p className="text-[19px] leading-7 text-navy-950">{r.plain_english}</p>
        <div>
          <blockquote className="text-sm leading-6 text-slate-600">“{r.quote}”</blockquote>
          <p className="mt-2 font-mono text-[11px] leading-4 text-slate-500">§ {r.clause}{r.page ? ` · p ${r.page}` : ''} · {r.document}</p>
          {r.conflict && <p className="mt-2 text-[13px] text-bad">Conflict flagged: {r.conflict}</p>}
        </div>
      </div>
    </section>
  );
}
