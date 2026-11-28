import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles, AlertTriangle, Search } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { SourceBadge, formulaSource } from '../../components/SourceBadge';
import { CtaButton } from '../../components/motion';
import { ALL_ENTRIES } from '../../data/library';
import { searchRules } from '../../calc/search';
import { citeRule } from '../../data/types';

const EXAMPLES = ['10 marla plot on 30 ft road height', '1 kanal house setbacks', '2 kanal apartment FAR', 'housing scheme open space graveyard', 'parking for marriage hall', 'conversion fee commercial', 'school per population', 'PCU motorcycle'];

export default function RulesSearch() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '10 marla plot on 30 ft road height');
  const [asked, setAsked] = useState(q);
  useEffect(() => { const p = params.get('q'); if (p) { setQ(p); setAsked(p); } }, [params]);
  const run = (text = q) => { setAsked(text); setParams(text ? { q: text } : {}); };
  const { parsed, hits } = searchRules(ALL_ENTRIES, asked, 20);

  const understood = [
    parsed.plotMarla !== null ? `plot ${parsed.plotMarla} marla (LDA)` : null,
    parsed.roadFt !== null ? `road ${parsed.roadFt} ft` : null,
    parsed.landUse ? `use: ${parsed.landUse.replace('_', ' ')}` : null,
    parsed.areaType ? `area: ${parsed.areaType.replace(/_/g, ' ')}` : null,
    ...parsed.topics.map((t) => `topic: ${t}`),
  ].filter(Boolean) as string[];

  return (
    <ToolPage id="rules-search" wide
      intro="Ask a simple question. FPro reads the plot size, road width, land use and topic with keyword rules (no AI, no internet) and shows matching rules with plain English, the source quote and the citation."
      inputs={
        <form onSubmit={(e) => { e.preventDefault(); run(); }} className="space-y-3">
          <label className="relative block"><span className="sr-only">Question</span>
            <Search size={18} className="absolute left-3 top-3 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. 10 marla plot on 30 ft road height" className="w-full rounded-xl border border-navy-950/[0.14] bg-white py-2.5 pl-10 pr-3 text-base outline-none focus:border-navy-500 focus:ring-2 focus:ring-navy-100" />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <CtaButton type="submit" label="Search the rules" hoverLabel="Find my answer" icon={Sparkles} />
            {EXAMPLES.map((ex) => <button key={ex} type="button" onClick={() => { setQ(ex); run(ex); }} className="h-8 rounded-lg px-3 text-xs text-slate-600 ring-1 ring-navy-950/[0.1] transition-colors duration-150 hover:bg-slate-100 hover:text-navy-950">{ex}</button>)}
          </div>
        </form>
      }
      result={
        <ResultCard title="Answers from your library" fileName="fpro-rules-search"
          empty={asked.trim() && hits.length === 0 ? 'Not found in library. Confirm with the authority.' : !asked.trim() ? 'Type a question above.' : null}
          inputs={[{ label: 'Question', value: asked }, { label: 'Understood as', value: understood.join('; ') || 'keywords only' }]}
          results={[{ label: 'Matching entries', value: hits.length, unit: 'rules / standards', primary: true, digits: 0 }, { label: 'Understood as', value: understood.join(' · ') || 'keywords only', primary: true }]}
          method="Keyword parsing and scoring (offline)"
          formula={['Plot size: "<n> marla" or "<n> kanal" (x 20)', 'Road width: "<n> ft road" or "road <n> ft"', 'Score = topic match + word matches + land use, plot size and road range fit', 'Rules whose plot or road range excludes your values are pushed down']}
          sources={[formulaSource('Keyword search over rules.json and standards.json'), ...hits.slice(0, 3).map((h) => citeRule(h.rule))]}
          assumptions={['Search is word-based, not AI. Rephrase with the topic word (height, FAR, setback, parking, fee) if results look off.', 'Plot sizes are read as LDA marla (225 sq ft).']}
        >
          <ol className="space-y-3">
            {hits.map((h, i) => (
              <li key={h.rule.id} className="group rounded-xl border border-navy-950/[0.08] p-4 transition-colors duration-150 hover:border-navy-950/20">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="num w-5 font-mono text-[11px] text-slate-400">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-medium text-navy-950"><span className="">{h.rule.topic}</span></span>
                  {h.rule.conflict && <span className="inline-flex items-center gap-1 rounded bg-[#c8102e]/[0.05] px-1.5 text-[#a50e27]"><AlertTriangle size={11} /> conflict</span>}
                  <span className="ml-auto text-slate-400">match {h.score}</span>
                </div>
                <p className="mt-1 text-sm text-slate-800">{h.rule.plain_english}</p>
                <blockquote className="mt-1 border-l-2 border-gold-300 pl-2 text-xs italic text-slate-600">"{h.rule.quote}"</blockquote>
                <div className="mt-1.5"><SourceBadge source={citeRule(h.rule)} /></div>
                {h.rule.conflict && <p className="mt-1 text-xs text-[#a50e27]">{h.rule.conflict}</p>}
              </li>
            ))}
          </ol>
        </ResultCard>
      }
    />
  );
}
