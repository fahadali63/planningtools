import { AlertTriangle, RotateCcw } from 'lucide-react';
import { DEFAULT_GROUPS, factoryDefault, useSettings } from '../store/settings';
import { Accordion } from '../components/Accordion';
import { num } from '../lib/format';
import { THEME_MODES, useTheme } from '../lib/theme';
import { useEffect, useState, type ReactNode } from 'react';
import { BottomBar, Footer, PageHeader, WRAP } from '../components/Shell';
import { Pill, Toggle } from '../components/ui';

function DefaultInput({ id, unit, label }: { id: string; unit: string; label: string }) {
  const override = useSettings((s) => s.overrides[id]);
  const setDefault = useSettings((s) => s.setDefault);
  const factory = factoryDefault(id);
  const current = override ?? factory;
  const isArr = Array.isArray(factory);
  const [text, setText] = useState(isArr ? (current as number[]).join(', ') : String(current));
  const [err, setErr] = useState<string | null>(null);
  const commit = (t: string) => {
    setText(t);
    if (isArr) {
      const parts = t.split(',').map((x) => num(x));
      if (parts.length !== (factory as number[]).length || parts.some((p) => !Number.isFinite(p) || p < 0)) { setErr(`Enter ${(factory as number[]).length} numbers separated by commas.`); return; }
      for (let i = 1; i < parts.length; i++) if (parts[i] < parts[i - 1]) { setErr('Values must increase.'); return; }
      setErr(null); setDefault(id, parts);
    } else {
      const v = num(t);
      if (!Number.isFinite(v) || v < 0) { setErr('Enter a number, zero or more.'); return; }
      setErr(null); setDefault(id, v);
    }
  };
  const changed = override !== undefined && JSON.stringify(override) !== JSON.stringify(factory);
  return (
    <div className="grid grid-cols-1 items-center gap-1 border-b border-slate-200 py-2 sm:grid-cols-[1fr_200px]">
      <div className="text-sm text-slate-700">{label} <span className="text-xs text-slate-400">({unit || 'no unit'})</span>{changed && <span className="ml-2 font-mono text-[11px] text-gold-700">edited</span>}</div>
      <div>
        <input value={text} onChange={(e) => commit(e.target.value)} inputMode="decimal" aria-label={label}
          className={`h-10 w-full rounded-[12px] border bg-slate-100 px-3 text-sm font-medium tabular-nums outline-none focus:border-navy-950 focus:bg-white ${err ? 'border-bad' : 'border-transparent'}`} />
        {err && <p className="text-xs text-bad">{err}</p>}
      </div>
    </div>
  );
}

function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap rounded-[22px] bg-slate-100 p-1">
      {options.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={`h-9 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150 ${v === value ? 'bg-navy-950 text-white' : 'text-slate-600 hover:text-navy-950'}`}>{l}</button>)}
    </div>
  );
}
function Row({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-slate-200 py-4"><div className="min-w-0 flex-1 basis-[220px]"><p className="text-[15px] font-semibold leading-5">{title}</p><p className="mt-1 text-[13px] leading-[18px] text-slate-600">{text}</p></div>{children}</div>;
}
const CARD = 'rounded-[28px] border border-slate-200 bg-white px-5 pb-3 pt-6 sm:px-7';

/** Saved tool inputs, report clips and suggestions. Settings and theme are not counted. */
const savedKeys = () => { try { return Object.keys(localStorage).filter((k) => k.startsWith('fpro:inputs:') || k === 'fpro:report-clips' || k === 'fpro:suggestions'); } catch { return []; } };

export default function SettingsPage() {
  const s = useSettings();
  const { mode, setMode } = useTheme();
  const [key, setKey] = useState(0);
  const [saved, setSaved] = useState(() => savedKeys().length);
  useEffect(() => { document.title = 'Settings · FPro Tools'; }, []);
  const clear = () => {
    if (!window.confirm(`Clear saved work from ${saved} ${saved === 1 ? 'place' : 'places'} on this device? This removes tool inputs, registers, reports and suggestions. It cannot be undone.`)) return;
    savedKeys().forEach((k) => localStorage.removeItem(k)); setSaved(0);
  };
  return (
    <>
      <PageHeader back={{ to: '/app', label: 'Dashboard' }} crumb="Preferences" title="Settings" text="Units, language and what this device keeps." />
      <main className={`${WRAP} pt-8 lg:pt-12`}>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <section className={CARD}><h2 className="head-3 mb-4">Units and language</h2>
            <Row title="Length" text="Used in every result."><Choice label="Length" value={s.lengthUnit} onChange={s.setLengthUnit} options={[['ft', 'Feet'], ['m', 'Metres']]} /></Row>
            <Row title="Marla size" text="The LDA rules define 225 sq ft in Lahore and 272 sq ft in other Punjab districts (BZR 2019, § 1.1). Building rules always use 225."><Choice label="Marla size" value={s.marlaSqft} onChange={s.setMarla} options={[[225, '225 sq ft'], [250, '250'], [272.25, '272.25']]} /></Row>
            <Row title="Search language" text="Search understands both. This sets its labels."><Choice label="Search language" value={s.searchLang} onChange={(v) => s.setPref({ searchLang: v })} options={[['en', 'English'], ['ur', 'Roman Urdu']]} /></Row>
            <Row title="Appearance" text="After sunset follows the sun in Lahore, worked out on this device. Printing is always white."><Choice label="Appearance" value={mode} onChange={setMode} options={THEME_MODES.map((t) => [t.id, t.label])} /></Row>
          </section>
          <section className={CARD}><h2 className="head-3 mb-4">This device</h2>
            <Row title="Remember recent tools" text="Shows them under Continue on the overview."><Toggle label="Remember recent tools" checked={s.rememberRecent} onChange={(v) => s.setPref({ rememberRecent: v })} /></Row>
            <Row title="Show clause references" text="Adds the clause and page tag next to results. Sources stay listed under every result."><Toggle label="Show clause references" checked={s.showRefs} onChange={(v) => s.setPref({ showRefs: v })} /></Row>
            <Row title="Reduce motion" text="Turns off sliding and scaling."><Toggle label="Reduce motion" checked={s.reduceMotion} onChange={(v) => s.setPref({ reduceMotion: v })} /></Row>
            <Row title="Saved work" text={saved ? `Work from ${saved} ${saved === 1 ? 'place' : 'places'} is stored in this browser only.` : 'Nothing is saved yet.'}><Pill kind="secondary" small onClick={clear} disabled={!saved}>Clear saved work</Pill></Row>
          </section>
        </div>
        <section className={`${CARD} mt-5 !pb-6`} key={key}>
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="head-3">Default factors</h2><Pill kind="secondary" small icon={RotateCcw} onClick={() => { if (window.confirm('Reset all default factors, marla size and units to factory values?')) { s.resetDefaults(); setKey((k) => k + 1); } }}>Reset to defaults</Pill></div>
          <p className="my-4 flex items-start gap-2.5 rounded-[14px] bg-warn-soft px-4 py-3 text-sm leading-5 text-warn"><AlertTriangle size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" /> Typical value, verify for your project. These are not from the rules library.</p>
          {DEFAULT_GROUPS.map((g) => <Accordion key={g.id} title={g.title} badge={<span className="font-mono text-xs font-normal text-slate-500">{g.items.length}</span>}>{g.items.map((it) => <DefaultInput key={it.id} id={it.id} unit={it.unit} label={it.label} />)}</Accordion>)}
        </section>
      </main>
      <Footer /><BottomBar />
    </>
  );
}
