import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, Home, Info, Moon, Search, Sun, X, LibraryBig, SlidersHorizontal, MessageSquarePlus } from 'lucide-react';
import { useEffect } from 'react';
import { STAGES, toolsByStage } from '../data/tools';
import { useSettings } from '../store/settings';
import { BrandMark } from './motion';
import { useTheme } from '../lib/theme';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function Keycap({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <kbd className={`inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] px-1.5 font-mono text-[11px] leading-none ${dark ? 'bg-white/[0.06] text-paper/60 shadow-[inset_0_-1px_0_rgba(250,246,236,0.08)]' : 'bg-white text-slate-500 shadow-[inset_0_-1px_0_rgba(11,11,12,0.12)] ring-1 ring-navy-950/10'}`}>
      {children}
    </kbd>
  );
}

/** Search field look-alike that opens quick actions (also Ctrl/Cmd + K). */
export function SearchWidget({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex h-9 w-full items-center gap-2.5 rounded-xl bg-slate-100 px-3 text-left text-sm text-slate-500 transition-colors duration-150 hover:bg-slate-200 hover:text-navy-950">
      <Search size={16} strokeWidth={1.5} />
      <span className="flex-1">Search</span>
      <span className="flex gap-1"><Keycap>{isMac ? '⌘' : 'Ctrl'}</Keycap><Keycap>K</Keycap></span>
    </button>
  );
}

export function Sidebar({ onSearch, mobileOpen, onClose }: { onSearch: () => void; mobileOpen: boolean; onClose: () => void }) {
  const open = useSettings((s) => s.sidebarOpen);
  const toggle = useSettings((s) => s.toggleGroup);
  const { dark, setMode } = useTheme();
  const loc = useLocation();
  const activeStage = STAGES.find((st) => toolsByStage(st.id).some((t) => loc.pathname === `/tools/${t.id}`))?.id;

  useEffect(() => { if (activeStage && open[activeStage] === undefined) toggle(activeStage, true); }, [activeStage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onClose(); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const row = ({ isActive }: { isActive: boolean }) =>
    `group flex h-9 items-center gap-2.5 rounded-xl px-3 text-sm transition-colors duration-150 ${isActive ? 'bg-navy-950 font-medium text-white [&_svg]:text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-navy-950'}`;

  return (
    <>
      <AnimatePresence>{mobileOpen && <motion.div className="fixed inset-0 z-30 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} />}</AnimatePresence>
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[272px] shrink-0 flex-col bg-white text-navy-950 transition-transform duration-300 ease-[var(--ease-out)] lg:static lg:my-6 lg:ml-6 lg:translate-x-0 lg:rounded-[28px] ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Main navigation"
      >
        <div className="flex h-20 items-center gap-2.5 px-5">
          <NavLink to="/" className="flex items-center gap-2.5" aria-label="FPro home">
            <BrandMark className="h-7 w-auto" />
            <span className="font-display text-[18px] font-semibold tracking-[-0.01em]">FPro</span>
          </NavLink>
          <span className="ml-auto font-mono text-[11px] text-slate-500 lg:block">Planning toolkit</span>
          <button type="button" onClick={onClose} className="ml-2 grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Close menu"><X size={18} strokeWidth={1.5} /></button>
        </div>
        <div className="px-4 pb-2"><SearchWidget onOpen={onSearch} /></div>

        <nav className="scroll-quiet flex-1 overflow-y-auto px-3 pb-6">
          <div className="mt-3 space-y-0.5">
            <NavLink to="/" end className={row}><Home size={16} strokeWidth={1.5} className="text-slate-500" /> Overview</NavLink>
          </div>

          <p className="mb-2 mt-6 px-2.5 text-xs text-slate-500">Workflow</p>
          <ul className="space-y-0.5">
            {STAGES.map((st) => {
              const tools = toolsByStage(st.id);
              const isOpen = open[st.id] ?? false;
              const isActive = st.id === activeStage;
              return (
                <li key={st.id}>
                  <button type="button" onClick={() => toggle(st.id)} aria-expanded={isOpen}
                    className={`flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm transition-colors duration-150 hover:bg-slate-100 ${isActive || isOpen ? 'font-medium text-navy-950' : 'text-slate-600'}`}>
                    <span className={`w-4 font-mono text-[11px] ${isActive ? 'text-navy-950' : 'text-slate-500'}`}>{st.step}</span>
                    <span className="flex-1 truncate">{st.title}</span>
                    <ChevronRight size={14} strokeWidth={1.5} className={`shrink-0 text-slate-500 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="ml-[17px] space-y-0.5 overflow-hidden border-l border-navy-950/[0.1] py-1 pl-2.5">
                        {tools.map((t) => (
                          <li key={t.id}>
                            <NavLink to={`/tools/${t.id}`} className={row}>
                              <t.icon size={16} strokeWidth={1.5} className="shrink-0 text-slate-500" /><span className="truncate">{t.name}</span>
                            </NavLink>
                          </li>
                        ))}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>

          <p className="mb-2 mt-6 px-2.5 text-xs text-slate-500">Reference</p>
          <ul className="space-y-0.5">
            <li><NavLink to="/library" className={row}><LibraryBig size={16} strokeWidth={1.5} className="text-slate-500" /> Rules library</NavLink></li>
            <li><NavLink to="/settings" className={row}><SlidersHorizontal size={16} strokeWidth={1.5} className="text-slate-500" /> Settings and defaults</NavLink></li>
            <li><NavLink to="/suggestions" className={row}><MessageSquarePlus size={16} strokeWidth={1.5} className="text-slate-500" /> Suggestions</NavLink></li>
            <li><NavLink to="/about" className={row}><Info size={16} strokeWidth={1.5} className="text-slate-500" /> About and method</NavLink></li>
          </ul>
        </nav>
        <div className="flex items-center justify-between border-t border-navy-950/[0.08] py-2 pl-5 pr-3">
          <p className="font-mono text-[11px] text-slate-500">Offline · saved on this device</p>
          <button type="button" onClick={() => setMode(dark ? 'light' : 'dark')} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'} className="grid h-9 w-9 place-items-center rounded-full text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-navy-950">{dark ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}</button>
        </div>
      </aside>
    </>
  );
}
