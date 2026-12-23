import { Suspense, lazy, useEffect, type ComponentType } from 'react';
import { Route, Routes, useLocation, useParams } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import Home from './pages/Home';
import Tools from './pages/Tools';
import Library from './pages/Library';
import SettingsPage from './pages/Settings';
import About from './pages/About';
import Suggestions from './pages/Suggestions';
import { toolById } from './data/tools';
import { useSettings } from './store/settings';
import { useThemeSync } from './lib/theme';
import { SearchHost } from './components/Search';
import { BottomBar, Footer, Notch, SearchBar, SitePlan, WRAP } from './components/Shell';
import { Pill } from './components/ui';
import { plotCheck } from './lib/plotCheck';
import { fmt } from './lib/format';

const Site = lazy(() => import('./site/Site'));
const Gis = lazy(() => import('./gis/Gis'));
const Draft = lazy(() => import('./draft/Draft'));
// The scheme planner uses the private engine, so its screen is only in the copy that runs on the owner's computer. Builds leave it out.
const Cad = (import.meta.env.DEV || import.meta.env.MODE === 'cad') ? lazy(() => import('./cad/Cad')) : null;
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
  const { key } = useLocation();
  const href = toolById(id)?.href;
  useEffect(() => { if (href) window.location.replace(href); }, [href]);
  if (href) return <ToolSkeleton />;
  const Comp = getTool(id);
  if (!Comp || !toolById(id)) return <NotFound />;
  // Keyed by visit: opening a tool from the search starts it fresh, with the file or plot size just chosen.
  return <><Comp key={id === 'rules-search' ? id : key} /><Footer /><BottomBar /></>;
}

/** The shape of a tool page while its code loads. */
function ToolSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <Notch><div className="h-[212px]" /></Notch>
      <div className={`${WRAP} grid gap-5 pt-12 lg:grid-cols-[minmax(0,1fr)_440px]`}><div className="h-96 rounded-[28px] bg-slate-100" /><div className="h-56 rounded-[28px] bg-slate-100" /></div>
    </div>
  );
}

function NotFound() {
  const ten = plotCheck(10);
  useEffect(() => { document.title = 'Page not found · FPro Tools'; }, []);
  return (
    <>
      <Notch hero>
        <SitePlan width={ten.width} depth={Math.round(ten.depth)} label={`10 marla · ${fmt(ten.env.maxGroundFloorSqft, 0)} sq ft covered`} />
        <div className="relative mx-auto flex min-h-[520px] max-w-[760px] flex-col items-center px-5 pt-20 text-center lg:min-h-[700px] lg:pt-36">
          <p className="text-[72px] font-extrabold leading-none tracking-[-0.03em] text-coral">404</p><h1 className="h-l mt-4">This page isn't here</h1>
          <p className="mb-6 mt-4 text-[17px] leading-7 text-white/70">The link may be old, or the tool has a new name. Search for it instead.</p>
          <SearchBar placeholder="Which tool were you looking for?" /><div className="mt-6"><Pill to="/app" kind="dark" arrow>Back to the overview</Pill></div>
        </div>
      </Notch>
      <Footer />
    </>
  );
}

export default function App() {
  useThemeSync();
  const { pathname, hash } = useLocation();
  const { reduceMotion, showRefs } = useSettings();
  useEffect(() => {
    // A new page starts at the top, unless the address names a part of it.
    const el = hash && pathname === '/' ? document.getElementById(hash.slice(1)) : null;
    if (el) el.scrollIntoView(); else window.scrollTo(0, 0);
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.documentElement.dataset.motion = reduceMotion ? 'reduce' : ''; document.documentElement.dataset.refs = showRefs ? '' : 'off'; }, [reduceMotion, showRefs]);
  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <Suspense fallback={<ToolSkeleton />}>
        <Routes>
          <Route path="/" element={<Site />} />
          <Route path="/app" element={<Home />} />
          <Route path="/gis" element={<Gis />} />
          <Route path="/cad" element={<Draft />} />
          {Cad && <Route path="/cad/plan" element={<Cad />} />}
          <Route path="/tools" element={<Tools />} />
          <Route path="/tools/:id" element={<ToolRoute />} />
          <Route path="/library" element={<Library />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/about" element={<About />} />
          <Route path="/suggestions" element={<Suggestions />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <SearchHost />
    </MotionConfig>
  );
}
