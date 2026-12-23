import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ToolPage } from '../../components/ToolPage';
import { STANDARDS, valueText } from '../../data/library';

export default function Standards() {
  const [q, setQ] = useState('');
  const cats = [...new Set(STANDARDS.map((s) => s.category))];
  const ql = q.toLowerCase();
  return (
    <ToolPage id="standards" inputs={null}
      intro={<>Every planning standard in the FPro library, grouped by topic, with its document, clause and page. These are the values the calculators use. For bylaws and rules, see the <Link to="/library" className="underline underline-offset-4">full library</Link>.</>}
      result={<div className="space-y-6">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter: school, water, park, PCU" aria-label="Filter standards" className="h-10 w-full max-w-md rounded-xl border border-navy-950/[0.14] bg-white px-3 text-sm" />
        {cats.map((c) => {
          const list = STANDARDS.filter((s) => s.category === c && (!ql || `${s.topic} ${s.plain_english} ${valueText(s.value)}`.toLowerCase().includes(ql)));
          if (!list.length) return null;
          return (
            <section key={c} className="rounded-2xl border border-slate-200 bg-white">
              <h2 className="border-b border-navy-950/[0.08] px-5 py-3 text-sm font-medium capitalize text-navy-950">{c.replace(/-/g, ' ')}</h2>
              <ul className="divide-y divide-navy-950/[0.06]">
                {list.map((s) => (
                  <li key={s.id} className="px-5 py-3">
                    <div className="text-sm leading-6 text-navy-950">{s.plain_english}</div>
                    <div className="ref mt-1 whitespace-normal! text-xs text-slate-500">{s.document} · § {s.clause}{s.page ? ` · p ${s.page}` : ''} · {s.unit}</div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>}
    />
  );
}
