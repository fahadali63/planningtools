import { Suspense, lazy, useEffect, useState, type ComponentType } from 'react';
import { Route, Routes, useParams, Link } from 'react-router-dom';
import { Menu, Search } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import Home from './pages/Home';
import Library from './pages/Library';
import SettingsPage from './pages/Settings';
import About from './pages/About';
import Suggestions from './pages/Suggestions';
import { toolById } from './data/tools';
import { BrandMark } from './components/motion';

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
  const [palette, setPalette] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
      if (e.key === 'Escape') setPalette(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-full">
      <Sidebar onSearch={() => setPalette(true)} mobileOpen={mobileNav} onClose={() => setMobileNav(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="app-header no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-navy-950/[0.08] bg-slate-50 px-4 lg:hidden">
          <button type="button" onClick={() => setMobileNav(true)} className="grid h-9 w-9 place-items-center rounded-lg text-navy-950 hover:bg-slate-100" aria-label="Open menu"><Menu size={20} strokeWidth={1.5} /></button>
          <Link to="/" className="flex items-center gap-2"><BrandMark className="h-6 w-auto" /><span className="font-display text-[17px] font-semibold">FPro</span></Link>
          <button type="button" onClick={() => setPalette(true)} className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-navy-950 hover:bg-slate-100" aria-label="Search">
            <Search size={18} strokeWidth={1.5} />
          </button>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-8 lg:px-12 lg:py-10">
          <Suspense fallback={<div className="py-20 text-center font-mono text-xs text-slate-500">Loading tool</div>}>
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
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}
