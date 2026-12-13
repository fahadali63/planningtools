import { Suspense, lazy, useEffect, useRef, useState, type ComponentType, type RefObject } from 'react';
import { Route, Routes, useLocation, useParams, Link } from 'react-router-dom';
import { ArrowUp, Menu, Search } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import Home from './pages/Home';
import Library from './pages/Library';
import SettingsPage from './pages/Settings';
import About from './pages/About';
import Suggestions from './pages/Suggestions';
import { toolById } from './data/tools';
import { BrandMark } from './components/motion';
import { useThemeSync } from './lib/theme';

const toolModules = import.meta.glob<{ default: ComponentType }>('./tools/*/index.tsx');

// Created once per tool: a new lazy() on every Suspense retry would never resolve.
const lazyTools = new Map<string, ComponentType>();
function getTool(id: string): ComponentType | null {
  const loader = toolModules[`./tools/${id}/index.tsx`];
  if (!loader) return null;
  if (!lazyTools.has(id)) lazyTools.set(id, lazy(loader));
  return lazyTools.get(id)!;
}

function ToolRoute() {
  const { id = '' } = useParams();
  const Comp = getTool(id);
  if (!Comp || !toolById(id)) return <NotFound />;
  return <Comp />;
}

/** The shape of a tool page while its code loads. */
function ToolSkeleton() {
  return (
    <div className="mx-auto max-w-[1360px]" role="status" aria-label="Loading tool">
      <div className="h-10 w-72 max-w-full rounded-xl bg-white/60" />
      <div className="mt-4 h-5 w-96 max-w-full rounded-lg bg-white/60" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:gap-8">
        <div className="h-80 rounded-2xl bg-white/60" />
        <div className="h-[480px] rounded-2xl bg-white/60" />
      </div>
    </div>
  );
}

/** Appears after about two screens of scrolling. Desktop only: phones have their own bottom bar. */
function BackToTop({ pane }: { pane: RefObject<HTMLElement | null> }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = pane.current;
    if (!el) return;
    const on = () => setShow(el.scrollTop > 1200);
    el.addEventListener('scroll', on, { passive: true });
    return () => el.removeEventListener('scroll', on);
  }, [pane]);
  if (!show) return null;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <button type="button" onClick={() => pane.current?.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })} aria-label="Back to top" title="Back to top"
      className="no-print absolute bottom-6 right-8 z-10 hidden h-11 w-11 place-items-center rounded-full border border-navy-950/10 bg-white text-navy-950 shadow-[0_4px_16px_rgba(28,28,30,0.14)] transition-colors duration-150 hover:bg-slate-100 lg:grid"><ArrowUp size={18} strokeWidth={1.5} /></button>
  );
}

function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-20 text-center">
      <h1 className="font-display text-3xl font-medium text-navy-950">Page not found</h1>
      <p className="mt-2 text-slate-600">There is no tool or page at this address.</p>
      <Link to="/" className="mt-4 inline-block text-sm font-medium text-navy-950 underline underline-offset-4">Back to overview</Link>
    </div>
  );
}

export default function App() {
  useThemeSync();
  const [palette, setPalette] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  // The window scrolls on phones, the main pane on desktop: a new page starts at the top in both.
  useEffect(() => { main.current?.scrollTo(0, 0); window.scrollTo(0, 0); }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
      if (e.key === 'Escape') setPalette(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app-bg min-h-full lg:h-screen lg:p-6">
      <div className="app-window flex min-h-screen lg:h-full lg:min-h-0 lg:overflow-hidden lg:rounded-[36px]">
      <Sidebar onSearch={() => setPalette(true)} mobileOpen={mobileNav} onClose={() => setMobileNav(false)} />
      <div className="app-pane relative flex min-w-0 flex-1 flex-col">
        <header className="app-header no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-navy-950/[0.08] bg-slate-100 px-4 lg:hidden">
          <button type="button" onClick={() => setMobileNav(true)} className="grid h-9 w-9 place-items-center rounded-lg text-navy-950 hover:bg-slate-100" aria-label="Open menu"><Menu size={20} strokeWidth={1.5} /></button>
          <Link to="/" className="flex items-center gap-2"><BrandMark className="h-6 w-auto" /><span className="font-display text-[17px] font-semibold">FPro</span></Link>
          <button type="button" onClick={() => setPalette(true)} className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-navy-950 hover:bg-slate-100" aria-label="Search">
            <Search size={18} strokeWidth={1.5} />
          </button>
        </header>
        <main ref={main} className="scroll-quiet flex-1 px-4 py-6 sm:px-8 lg:min-h-0 lg:overflow-y-auto lg:px-8 lg:py-8">
          <Suspense fallback={<ToolSkeleton />}>
            <Routes>
              <Route path="/" element={<Home onSearch={() => setPalette(true)} />} />
              <Route path="/tools/:id" element={<ToolRoute />} />
              <Route path="/library" element={<Library />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/about" element={<About />} />
              <Route path="/suggestions" element={<Suggestions />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
        <BackToTop pane={main} />
      </div>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}
