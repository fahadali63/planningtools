// The page frame from the design: a dark notched panel that holds the logo, navigation and page title, and the footer.
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowUpRight, ChevronRight, FileUp, LayoutGrid, Moon, Search, SlidersHorizontal, Sun, X } from 'lucide-react';
import { version } from '../../package.json';
import { STAGES, TOOLS, toolsByStage } from '../data/tools';
import { useSearch } from '../store/search';
import { useTheme } from '../lib/theme';
import { Logo } from './brand';
import { Keycap, MOD, Pill } from './ui';

export const NAV = [{ to: '/app', label: 'Dashboard' }, { to: '/tools', label: 'All tools' }, { to: '/library', label: 'Rules library' }, { to: '/about', label: 'About' }];

function Menu({ onClose, links }: { onClose: () => void; links: { to: string; label: string }[] }) {
  const { dark, setMode } = useTheme();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <motion.div role="dialog" aria-label="Menu" className="notch !fixed inset-0 z-40 !m-0 overflow-y-auto bg-panel !p-5" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
      <div className="flex items-center justify-between"><Logo size={34} white /><button type="button" autoFocus onClick={onClose} aria-label="Close menu" className="grid h-12 w-12 place-items-center rounded-full bg-[#fff] text-ink"><X size={20} strokeWidth={1.75} /></button></div>
      <nav className="mt-8" aria-label="Menu">
        {links.map((l) => l.to.startsWith('#')
          ? <a key={l.to} href={l.to} onClick={onClose} className="flex h-14 items-center justify-between border-b border-white/10 text-xl font-bold">{l.label}<ChevronRight size={18} className="text-white/50" /></a>
          : <Link key={l.to} to={l.to} onClick={onClose} className="flex h-14 items-center justify-between border-b border-white/10 text-xl font-bold">{l.label}<ChevronRight size={18} className="text-white/50" /></Link>)}
      </nav>
      <div className="mt-6 flex flex-wrap gap-2">
        <Pill to="/suggestions" kind="accent" arrow onClick={onClose}>Suggest a tool</Pill>
        <Pill kind="dark" icon={dark ? Sun : Moon} onClick={() => setMode(dark ? 'light' : 'dark')}>{dark ? 'Light mode' : 'Dark mode'}</Pill>
      </div>
      <p className="eyebrow mt-10 text-white/60">Stages</p>
      <ul className="mt-2 grid gap-x-8 sm:grid-cols-2">
        {STAGES.map((s) => <li key={s.id}><Link to={`/tools#${s.id}`} onClick={onClose} className="flex h-12 items-center gap-3 border-b border-white/10 text-[15px]"><s.icon size={18} strokeWidth={1.75} className="text-white/60" />{s.title}<span className="num ml-auto font-mono text-xs text-white/50">{toolsByStage(s.id).length}</span></Link></li>)}
      </ul>
    </motion.div>
  );
}

interface NotchProps { children: ReactNode; className?: string; nav?: { to: string; label: string }[]; home?: string; action?: { label: string; to: string }; /** The home hero has its own large search, so its header shows settings instead. */ hero?: boolean }

/** The dark notched panel with the navigation in its tab. */
export function Notch({ children, className = '', nav = NAV, home = '/app', action = { label: 'Suggest a tool', to: '/suggestions' }, hero = false }: NotchProps) {
  const [menu, setMenu] = useState(false);
  const { hash } = useLocation();
  const show = useSearch((s) => s.show);
  const item = (active: boolean) => `flex h-10 items-center rounded-full px-[18px] text-sm font-medium transition-colors duration-150 ${active ? 'bg-[#fff] text-ink' : 'text-white/75 hover:text-white'}`;
  const site = nav !== NAV;
  return (
    <header className={`notch ${className}`}>
      <div className="notch-tab" />
      <Link to={home} aria-label="FPro Tools home" className="notch-logo absolute left-1 top-1.5 min-[1180px]:left-5 min-[1180px]:top-5"><span className="min-[1180px]:hidden"><Logo size={34} /></span><span className="max-[1179px]:hidden"><Logo size={40} /></span></Link>
      <div className="no-print absolute inset-x-[calc(var(--nl)+12px)] top-0 flex h-[var(--nh)] items-center justify-end gap-2" style={{ right: 'calc(var(--nr) + 12px)' }}>
        <nav aria-label="Main" className="on-dark mr-auto hidden items-center rounded-full p-1 min-[1180px]:ml-4 min-[1180px]:flex">
          {nav.map((n, i) => n.to.startsWith('#')
            ? <a key={n.to} href={n.to} className={item(hash ? hash === n.to : i === 0)}>{n.label}</a>
            : <NavLink key={n.to} to={n.to} className={({ isActive }) => item(isActive)}>{n.label}</NavLink>)}
        </nav>
        {!site && (hero
          ? <Link to="/settings" aria-label="Settings" title="Settings" className="on-dark hidden h-10 w-10 place-items-center rounded-full text-white hover:bg-white/15 min-[1180px]:mr-4 min-[1180px]:grid"><SlidersHorizontal size={17} strokeWidth={1.75} /></Link>
          : <button type="button" onClick={() => show()} className="on-dark hidden h-11 items-center gap-2.5 rounded-full pl-4 pr-2 text-sm text-white/75 transition-colors duration-150 hover:text-white sm:flex min-[1180px]:mr-4"><Search size={17} strokeWidth={1.75} /> Search tools <kbd className="ml-1 rounded-md bg-[#f3f4f6] px-1.5 py-1 font-mono text-[11px] leading-none text-[#5c5f66]">{MOD} K</kbd></button>)}
      </div>
      <div className="no-print absolute right-0 top-0 flex h-[var(--nh)] items-center gap-2 min-[1180px]:right-3 min-[1180px]:h-[80px]">
        <div className="hidden items-center gap-2 min-[1180px]:flex">
          <Link to={action.to} className="flex h-12 items-center notch-act rounded-full bg-[#0f0f11] px-[22px] text-sm font-semibold text-[#fff] transition-colors duration-150 hover:bg-[#2a2a30]">{action.label}</Link>
          <Link to={action.to} aria-hidden tabIndex={-1} className="grid h-12 w-12 notch-act place-items-center rounded-full bg-[#0f0f11] text-[#fff] transition-colors duration-150 hover:bg-[#2a2a30]"><ArrowUpRight size={18} strokeWidth={2} /></Link>
        </div>
        <button type="button" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu} className="grid h-12 w-12 notch-act place-items-center rounded-full bg-[#0f0f11] text-[#fff] min-[1180px]:hidden"><LayoutGrid size={19} strokeWidth={1.75} /></button>
      </div>
      <div className="notch-body">{children}</div>
      <AnimatePresence>{menu && <Menu links={nav} onClose={() => setMenu(false)} />}</AnimatePresence>
    </header>
  );
}

/** Header for every page except the overview: breadcrumb, title, one line, and actions on the right. */
export function PageHeader({ back, crumb, title, text, actions, children }: { back: { to: string; label: string }; crumb: ReactNode; title: string; text?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <Notch>
      <svg aria-hidden className="no-print absolute bottom-0 right-0 hidden h-full w-[440px] md:block" viewBox="0 0 440 212" preserveAspectRatio="xMaxYMin slice">
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={16.5 + i * 88} y={46.5} width={79} height={119} fill="none" stroke="#fff" strokeOpacity={0.12} />)}
        <rect x={16} y={186} width={424} height={60} fill="#fff" fillOpacity={0.07} />
      </svg>
      <div className="relative px-5 pb-7 pt-5 sm:px-8 min-[1180px]:min-h-[212px] min-[1180px]:px-12 min-[1180px]:pb-8 min-[1180px]:pt-8">
        <nav className="no-print flex items-center gap-2 text-[13px] text-white/75" aria-label="Breadcrumb">
          <Link to={back.to} className="flex items-center gap-2 hover:text-white"><ArrowLeft size={15} strokeWidth={1.75} />{back.label}</Link>
          <ChevronRight size={14} strokeWidth={1.75} className="text-white/50" /><span className="text-[#ff8a83]">{crumb}</span>
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="min-w-0 max-w-[820px]"><h1 className="h-l mt-2 pb-1">{title}</h1>{text && <div className="mt-2 text-[15px] leading-6 text-white/65 sm:text-[17px]">{text}</div>}</div>
          {actions}
        </div>
        {children}
      </div>
    </Notch>
  );
}

export function Footer() {
  return (
    <footer className="no-print mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-8 gap-y-5 px-5 pb-28 pt-10 text-sm text-slate-600 sm:px-10 sm:pb-14 min-[1180px]:px-16">
      <Link to="/" aria-label="FPro Tools website"><Logo size={38} /></Link>
      <p className="mr-auto text-[13px]">Your files are read on this device and never uploaded. Tools marked Online ask public map services for the area you pick.</p>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3 font-medium">
        {[['/tools', 'All tools'], ['/library', 'Rules library'], ['/settings', 'Settings'], ['/about', 'About'], ['/suggestions', 'Suggest a tool']].map(([to, l]) => <Link key={to} to={to} className="hover:text-navy-950">{l}</Link>)}
      </nav>
      <span className="font-mono text-xs text-slate-500">v{version}</span>
    </footer>
  );
}

/** The large white search field. It opens the search window; typing happens there. */
export function SearchBar({ placeholder = 'Which tool do you need? Type, or drop a file', accent = false, className = '' }: { placeholder?: string; accent?: boolean; className?: string }) {
  const show = useSearch((s) => s.show);
  return (
    <button type="button" onClick={() => show()} className={`group flex h-16 w-full items-center gap-3.5 rounded-full bg-[#fff] pl-6 pr-2 text-left text-[#8e9198] transition-transform duration-150 active:scale-[0.995] ${accent ? 'ring-2 ring-coral' : ''} ${className}`}>
      <Search size={21} strokeWidth={1.75} className="shrink-0 text-ink" />
      <span className="min-w-0 flex-1 truncate text-[15px] text-[#686b73] sm:text-[17px]">{placeholder}</span>
      <span className="hidden gap-1 sm:flex [&_kbd]:border-[#e3e5e8] [&_kbd]:bg-[#f3f4f6] [&_kbd]:text-[#5c5f66]"><Keycap>{MOD}</Keycap><Keycap>K</Keycap></span>
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-[#fff] ${accent ? 'bg-coral' : 'bg-ink'}`}><ChevronRight size={20} strokeWidth={2} className="transition-transform duration-150 group-hover:translate-x-0.5" /></span>
    </button>
  );
}

/** Phones: the search stays at the bottom, next to a button that opens a file. */
export function BottomBar() {
  const show = useSearch((s) => s.show);
  return (
    <div className="no-print fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-20 flex h-[60px] items-center rounded-full bg-[#0f0f11] pl-5 pr-1.5 text-[#fff] shadow-[0_8px_24px_-4px_rgba(15,15,18,0.35)] sm:hidden">
      <button type="button" onClick={() => show()} className="flex h-full flex-1 items-center gap-3 text-left text-[15px] text-[#ffffffa8]"><Search size={19} strokeWidth={1.75} className="text-[#fff]" />Search or drop a file</button>
      <label className="grid h-12 w-12 cursor-pointer place-items-center rounded-full bg-coral focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#fff]" title="Open a file"><FileUp size={19} strokeWidth={1.75} /><span className="sr-only">Open a file</span>
        <input type="file" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) show({ file: f }); e.target.value = ''; }} /></label>
    </div>
  );
}

/** Site plan drawn behind the hero: plots, roads, and the checked plot in coral. The label is computed from the rules library. */
export function SitePlan({ label, width, depth }: { label: string; width: number; depth: number }) {
  const line = { fill: 'none', stroke: '#fff', strokeOpacity: 0.12 } as const;
  const mono = { fontFamily: '"JetBrains Mono Variable", monospace', fontSize: 11, fill: 'rgba(255,255,255,0.65)' } as const;
  const row = (y: number, h: number) => [24, 86, 148, 272, 334, 396, 458, 520, 582, 644, 706, 768, 830, 892, 954, 1016, 1078, 1140, 1264, 1326].map((x) => <rect key={`${y}-${x}`} x={x + 0.5} y={y + 0.5} width={55} height={h} {...line} />);
  const cx = 1086, cy = 437, cw = 117, ch = 87;
  return (
    <svg aria-hidden viewBox="0 0 1408 700" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block">
      <rect x={181} width={39} height={700} fill="#fff" fillOpacity={0.045} /><rect x={1194} width={39} height={700} fill="#fff" fillOpacity={0.045} />
      {[0, 1, 2, 3, 4, 5].map((i) => <g key={i}><rect x={24.5} y={24.5 + i * 66} width={139} height={57} {...line} /><rect x={1250.5} y={24.5 + i * 66} width={139} height={57} {...line} /></g>)}
      {row(437, 87)}{row(596, 90)}
      <rect y={536} width={1408} height={43} fill="#26272c" /><line x2={1408} y1={558} y2={558} stroke="#fff" strokeOpacity={0.3} strokeDasharray="12 12" />
      <rect x={cx - 6} y={cy - 6} width={cw + 12} height={ch + 8} fill="#1c1c20" />
      <rect x={cx} y={cy} width={cw} height={ch} fill="#F25C54" fillOpacity={0.28} stroke="#F25C54" strokeWidth={1.5} />
      <rect x={cx + 10} y={cy + 11} width={cw - 20} height={ch - 26} fill="none" stroke="#F25C54" strokeDasharray="4 3" />
      <line x1={cx} x2={cx + cw} y1={cy - 7} y2={cy - 7} stroke="#fff" strokeOpacity={0.6} /><text x={cx + cw / 2} y={cy - 12} textAnchor="middle" style={mono}>{width} ft</text>
      <text x={cx - 8} y={cy + ch / 2} textAnchor="middle" transform={`rotate(-90 ${cx - 8} ${cy + ch / 2})`} style={mono}>{depth} ft</text>
      <g transform={`translate(${cx + cw / 2},${cy - 60})`}><rect x={-98} y={-14} width={196} height={28} rx={14} fill="#F25C54" /><text y={4.5} textAnchor="middle" fontSize={12} fontWeight={600} fill="#fff">{label}</text></g>
      <g transform="translate(38,468)"><path d="M0 9 4.5 0 9 9Z" fill="#fff" fillOpacity={0.65} /><text x={1} y={28} style={mono}>N</text></g>
      <g transform="translate(60,496)"><line x2={90} stroke="#fff" strokeOpacity={0.4} strokeWidth={2} /><line x2={45} stroke="#fff" strokeWidth={2} /><text y={16} textAnchor="middle" style={mono}>0</text><text x={45} y={16} textAnchor="middle" style={mono}>10</text><text x={92} y={16} textAnchor="middle" style={mono}>20 m</text></g>
    </svg>
  );
}

/** Three small facts at the foot of a hero. */
export function HeroStats() {
  return (
    <dl className="flex gap-2 max-lg:grid max-lg:grid-cols-3">
      {[[TOOLS.length, 'tools'], [STAGES.length, 'stages'], ['0', 'of your files uploaded']].map(([v, k]) => (
        <div key={k} className="on-dark flex flex-row-reverse items-baseline justify-end gap-1.5 bg-panel px-4 max-lg:flex-col-reverse max-lg:rounded-2xl max-lg:py-3 lg:h-[42px] lg:items-center lg:rounded-full">
          <dt className="text-xs text-white/65">{k}</dt><dd className="num text-sm font-bold max-lg:text-2xl">{v}</dd></div>
      ))}
    </dl>
  );
}

export const WRAP = 'mx-auto w-full max-w-[1440px] px-4 sm:px-10 min-[1180px]:px-16';
