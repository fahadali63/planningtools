import { Command } from 'cmdk';
import { AnimatePresence, motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, Home, Moon, Sun, LibraryBig, Printer, Ruler, Search, SlidersHorizontal, Info, Scale, BookOpenText, MessageSquarePlus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { STAGES, TOOLS } from '../data/tools';
import { useSettings } from '../store/settings';
import { Keycap } from './Sidebar';
import { useTheme } from '../lib/theme';
import { searchTools, semanticTools, blend, understand, type ToolHit } from '../lib/smartSearch';
import { searchRules } from '../calc/search';
import { RULES } from '../data/library';

const GH = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-slate-500';
const ITEM = 'flex h-10 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm text-navy-900 aria-selected:bg-slate-100 [&_svg]:shrink-0 [&_svg]:text-slate-400 aria-selected:[&_svg]:text-navy-950';

/** Quick actions (Ctrl/Cmd + K). */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const recent = useSettings((s) => s.recent);
  const unit = useSettings((s) => s.lengthUnit);
  const setUnit = useSettings((s) => s.setLengthUnit);
  const marla = useSettings((s) => s.marlaSqft);
  const setMarla = useSettings((s) => s.setMarla);
  const { dark, setMode } = useTheme();
  const [q, setQ] = useState('');
  const go = (path: string) => { nav(path); onClose(); setQ(''); };
  const query = q.trim();
  const kw = useMemo(() => (query ? searchTools(query, 14) : []), [query]);
  const [sem, setSem] = useState<ToolHit[] | null>(null);
  const [semOn, setSemOn] = useState(false);
  useEffect(() => {
    let live = true;
    if (query.length < 3) { setSem(null); return; }
    const t = setTimeout(() => { semanticTools(query, 14).then((r) => { if (live) { setSem(r); setSemOn(!!r); } }); }, 180);
    return () => { live = false; clearTimeout(t); };
  }, [query]);
  const best = query ? blend(kw, sem, 10) : [];
  const understood = query ? understand(query).notes.slice(0, 4) : [];
  const ruleHits = useMemo(() => (query.length > 2 ? searchRules(RULES, query, 3).hits : []), [query]);
  const actionMatch = (v: string) => !query || v.toLowerCase().includes(query.toLowerCase());

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[12vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onMouseDown={onClose}>
          <motion.div initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -4, opacity: 0 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[600px] overflow-hidden rounded-2xl bg-white shadow-[0_24px_64px_-16px_rgba(11,11,12,0.35)] ring-1 ring-navy-950/10" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Quick actions">
            <Command label="Quick actions" loop shouldFilter={false}>
              <div className="flex h-14 items-center gap-3 border-b border-navy-950/[0.08] px-4">
                <Search size={18} strokeWidth={1.5} className="text-slate-400" />
                <Command.Input autoFocus value={q} onValueChange={setQ} placeholder="Ask in your own words: how tall can I build on 10 marla?" className="h-full flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-400" />
                <span className="hidden sm:block"><Keycap>Esc</Keycap></span>
                <button type="button" onClick={onClose} aria-label="Close search" className="grid h-9 w-9 place-items-center rounded-full text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-navy-950"><X size={18} strokeWidth={1.5} /></button>
              </div>
              {understood.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-navy-950/[0.06] px-4 py-2 font-mono text-[11px] text-slate-500">
                  <span>understood:</span>{understood.map((u) => <span key={u} className="text-navy-950">{u}</span>)}
                  <span className="ml-auto">{semOn ? 'meaning search on' : 'phrase search'}</span>
                </div>
              )}
              <Command.List className="max-h-[56vh] overflow-y-auto p-2">
                <Command.Empty className="px-3 py-8 text-center text-sm text-slate-500">No tool matches. Try other words, or search the rules library</Command.Empty>

                {best.length > 0 && (
                  <Command.Group heading="Best matches" className={GH}>
                    {best.map(({ tool: t }) => (
                      <Command.Item key={`b-${t.id}`} value={`best ${t.id}`} onSelect={() => go(`/tools/${t.id}`)} className={ITEM}>
                        <t.icon size={16} strokeWidth={1.5} />
                        <span className="flex-1 truncate">{t.name}</span>
                        <span className="hidden truncate text-xs text-slate-500 sm:block">{t.short}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {query.length > 2 && (
                  <Command.Group heading="Rules library" className={GH}>
                    {ruleHits.map((h) => (
                      <Command.Item key={h.rule.id} value={`rule ${h.rule.id}`} onSelect={() => go(`/tools/rules-search?q=${encodeURIComponent(q)}`)} className={ITEM}>
                        <Scale size={16} strokeWidth={1.5} /> <span className="flex-1 truncate">{h.rule.plain_english}</span> <span className="ref hidden sm:block">§ {h.rule.clause}</span>
                      </Command.Item>
                    ))}
                    <Command.Item value={`ask ${q}`} onSelect={() => go(`/tools/rules-search?q=${encodeURIComponent(q)}`)} className={ITEM}>
                      <Scale size={16} strokeWidth={1.5} /> <span className="flex-1 truncate">Search the rules for “{q}”</span> <CornerDownLeft size={14} strokeWidth={1.5} />
                    </Command.Item>
                  </Command.Group>
                )}

                {recent.length > 0 && !q && (
                  <Command.Group heading="Recent" className={GH}>
                    {recent.map((id) => { const t = TOOLS.find((x) => x.id === id); if (!t) return null; return (
                      <Command.Item key={`r-${id}`} value={`recent ${t.name}`} onSelect={() => go(`/tools/${t.id}`)} className={ITEM}><t.icon size={16} strokeWidth={1.5} /> {t.name}</Command.Item>
                    ); })}
                  </Command.Group>
                )}

                {!query && <Command.Group heading="Actions" className={GH}>
                  <Command.Item value="overview home" onSelect={() => go('/')} className={ITEM}><Home size={16} strokeWidth={1.5} /> Overview</Command.Item>
                  <Command.Item value="rules library browse" onSelect={() => go('/library')} className={ITEM}><LibraryBig size={16} strokeWidth={1.5} /> Rules library</Command.Item>
                  <Command.Item value={`units ${unit === 'ft' ? 'metres' : 'feet'}`} onSelect={() => { setUnit(unit === 'ft' ? 'm' : 'ft'); onClose(); }} className={ITEM}><Ruler size={16} strokeWidth={1.5} /> Show results in {unit === 'ft' ? 'metres' : 'feet'}</Command.Item>
                  {[225, 250, 272.25].filter((m) => m !== marla).map((m) => (
                    <Command.Item key={m} value={`marla size ${m}`} onSelect={() => { setMarla(m); onClose(); }} className={ITEM}><BookOpenText size={16} strokeWidth={1.5} /> <span className="flex-1">Marla of {m} sq ft</span> <span className="ref">now {marla}</span></Command.Item>
                  ))}
                  <Command.Item value="dark light mode theme" onSelect={() => { setMode(dark ? 'light' : 'dark'); onClose(); }} className={ITEM}>{dark ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />} Switch to {dark ? 'light' : 'dark'} mode</Command.Item>
                  <Command.Item value="print pdf current page" onSelect={() => { onClose(); setTimeout(() => window.print(), 150); }} className={ITEM}><Printer size={16} strokeWidth={1.5} /> Print or save as PDF</Command.Item>
                  <Command.Item value="settings defaults" onSelect={() => go('/settings')} className={ITEM}><SlidersHorizontal size={16} strokeWidth={1.5} /> Settings and defaults</Command.Item>
                  <Command.Item value="about formulas method" onSelect={() => go('/about')} className={ITEM}><Info size={16} strokeWidth={1.5} /> About and method</Command.Item>
                  <Command.Item value="suggest a tool feedback" onSelect={() => go('/suggestions')} className={ITEM}><MessageSquarePlus size={16} strokeWidth={1.5} /> Suggest a tool or improvement</Command.Item>
                </Command.Group>}

                {query && actionMatch('suggest feedback idea request') && (
                  <Command.Group heading="Actions" className={GH}>
                    <Command.Item value="suggest" onSelect={() => go('/suggestions')} className={ITEM}><MessageSquarePlus size={16} strokeWidth={1.5} /> Suggest a tool or improvement</Command.Item>
                  </Command.Group>
                )}

                {!query && STAGES.map((st) => (
                  <Command.Group key={st.id} heading={`${st.step} · ${st.title}`} className={GH}>
                    {TOOLS.filter((t) => t.stage === st.id).map((t) => (
                      <Command.Item key={t.id} value={`${t.name} ${t.short} ${t.keywords}`} onSelect={() => go(`/tools/${t.id}`)} className={ITEM}>
                        <t.icon size={16} strokeWidth={1.5} />
                        <span className="flex-1 truncate">{t.name}</span>
                        <span className="hidden truncate text-xs text-slate-500 sm:block">{t.short}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                ))}
              </Command.List>
              <div className="flex items-center gap-4 border-t border-navy-950/[0.08] px-4 py-2.5 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><Keycap>↑</Keycap><Keycap>↓</Keycap> move</span>
                <span className="flex items-center gap-1.5"><Keycap>Enter</Keycap> open</span>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
