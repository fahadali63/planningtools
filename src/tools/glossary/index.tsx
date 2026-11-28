import { useState } from 'react';
import { ToolPage } from '../../components/ToolPage';
import { ExportBar } from '../../components/ExportBar';
import { GLOSSARY } from '../../data/glossary';

export default function Glossary() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const cats = ['All', ...new Set(GLOSSARY.map((t) => t.cat))];
  const ql = q.trim().toLowerCase();
  const list = GLOSSARY.filter((t) => (cat === 'All' || t.cat === cat) && (!ql || [t.ur, t.roman, t.en, t.def].some((x) => x.toLowerCase().includes(ql))));
  return (
    <ToolPage id="glossary" inputs={null}
      intro="Urdu, Roman Urdu and English terms used in planning, land revenue records and property transactions, with plain explanations. Search in any of the three. Explanations are general, not legal definitions."
      result={<section className="rounded-2xl border border-navy-950/[0.08] bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-navy-950/[0.08] px-5 py-4">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: khasra, انتقال, mutation" aria-label="Search the glossary" className="h-10 min-w-0 flex-1 rounded-[10px] border border-navy-950/[0.14] px-3 text-sm" />
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className="h-10 rounded-[10px] border border-navy-950/[0.14] bg-white px-3 text-sm">{cats.map((c) => <option key={c}>{c}</option>)}</select>
          <ExportBar fileName="fpro-glossary" getText={() => list.map((t) => `${t.en} | ${t.roman} | ${t.ur}: ${t.def}`).join('\n')} getSheets={() => [{ name: 'Glossary', rows: [['English', 'Roman Urdu', 'Urdu', 'Category', 'Explanation'], ...list.map((t) => [t.en, t.roman, t.ur, t.cat, t.def])] }]} />
        </div>
        <ul className="divide-y divide-navy-950/[0.06]">
          {list.map((t) => (
            <li key={t.roman} className="grid gap-1 px-5 py-3 sm:grid-cols-[180px_1fr_120px] sm:items-baseline sm:gap-4">
              <div><div className="text-sm font-medium text-navy-950">{t.en}</div><div className="font-mono text-xs text-slate-500">{t.roman}</div></div>
              <div className="text-sm leading-6 text-slate-600">{t.def}</div>
              <div dir="rtl" lang="ur" className="text-lg text-navy-950 sm:text-right" style={{ fontFamily: '"Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", serif' }}>{t.ur}</div>
            </li>
          ))}
          {!list.length && <li className="px-5 py-8 text-center text-sm text-slate-500">No term matches.</li>}
        </ul>
      </section>}
    />
  );
}
