import { RotateCcw, Ruler, Settings as Cog, SlidersHorizontal, AlertTriangle } from 'lucide-react';
import { DEFAULT_GROUPS, factoryDefault, useSettings } from '../store/settings';
import { HoverHeading, Reveal } from '../components/motion';
import { Accordion } from '../components/Accordion';
import { num } from '../lib/format';
import { THEME_MODES, useTheme } from '../lib/theme';
import { useState } from 'react';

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
    <div className="grid grid-cols-1 items-center gap-1 border-b border-dashed border-navy-950/[0.06] py-2 sm:grid-cols-[1fr_200px]">
      <div className="text-sm text-slate-700">{label} <span className="text-xs text-slate-400">({unit || 'no unit'})</span>{changed && <span className="ml-2 font-mono text-[11px] text-gold-700">edited</span>}</div>
      <div>
        <input value={text} onChange={(e) => commit(e.target.value)} inputMode="decimal" aria-label={label}
          className={`w-full rounded-lg border px-3 py-1.5 text-sm tabular-nums outline-none focus:ring-2 ${err ? 'border-rose-400 focus:ring-rose-200' : 'border-navy-950/[0.14] focus:ring-navy-100'}`} />
        {err && <p className="text-xs text-bad">{err}</p>}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { marlaSqft, setMarla, lengthUnit, setLengthUnit, resetDefaults } = useSettings();
  const { mode, setMode } = useTheme();
  const [key, setKey] = useState(0);
  return (
    <div className="mx-auto max-w-4xl space-y-5" key={key}>
      <Reveal>
        <div className="max-w-3xl">
          <div>
            <HoverHeading text="Settings & default factors" className="text-[32px] leading-[1.1] text-navy-950 sm:text-[40px]" />
            <p className="mt-3 text-[15px] leading-6 text-slate-600">Saved on this device. Default factors are typical values, not regulations.</p>
          </div>
        </div>
      </Reveal>

      <section className="rounded-2xl border border-white bg-white p-5">
        <h2 className="group mb-3 flex items-center gap-2 font-medium text-navy-950"><Ruler size={18} className="text-slate-400" /><span className="">Display and units</span></h2>
        <div className="mb-5">
          <p className="mb-1 text-sm font-medium text-slate-700">Appearance</p>
          <div className="flex flex-wrap gap-2">
            {THEME_MODES.map((t) => (
              <button key={t.id} type="button" aria-pressed={mode === t.id} onClick={() => setMode(t.id)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ${mode === t.id ? 'bg-navy-950 text-paper ring-navy-900' : 'bg-white text-navy-950 ring-slate-300 hover:bg-navy-50'}`}>{t.label}</button>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-500">After sunset follows the sun in Lahore, worked out on this device with the same solar formula as Sun and Shadow. Printing always gives a white page.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-sm font-medium text-slate-700">Marla size</p>
            <div className="flex flex-wrap gap-2">
              {[225, 250, 272.25].map((m) => (
                <button key={m} type="button" onClick={() => setMarla(m)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ${marlaSqft === m ? 'bg-navy-950 text-paper ring-navy-900' : 'bg-white text-navy-950 ring-slate-300 hover:bg-navy-50'}`}>{m} sq ft</button>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">LDA regulations define 225 sq ft in Lahore and 272 sq ft in other Punjab districts (BZR 2019, clause 1.1). Building rules always use 225.</p>
          </div>
          <div>
            <p className="mb-1 text-sm font-medium text-slate-700">Length units for results</p>
            <div className="flex gap-2">
              {(['ft', 'm'] as const).map((u) => (
                <button key={u} type="button" onClick={() => setLengthUnit(u)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ${lengthUnit === u ? 'bg-navy-950 text-paper ring-navy-900' : 'bg-white text-navy-950 ring-slate-300 hover:bg-navy-50'}`}>{u === 'ft' ? 'Feet' : 'Metres'}</button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center gap-2">
          <h2 className="group flex items-center gap-2 font-medium text-navy-950"><SlidersHorizontal size={18} className="text-slate-400" /><span className="">Default factors</span></h2>
          <button type="button" onClick={() => { if (window.confirm('Reset all default factors, marla size and units to factory values?')) { resetDefaults(); setKey((k) => k + 1); } }}
            className="group ml-auto inline-flex items-center gap-1.5 rounded-full border border-navy-950/[0.14] bg-white px-3 py-1.5 text-xs font-medium text-navy-950 hover:bg-navy-50">
            <RotateCcw size={14} className="" /> Reset to defaults
          </button>
        </div>
        <p className="flex items-center gap-2.5 rounded-xl border border-gold-400/50 bg-gold-50 px-4 py-3 text-sm text-gold-800"><AlertTriangle size={16} strokeWidth={1.5} /> Typical value, verify for your project. These are not from the rules library.</p>
        {DEFAULT_GROUPS.map((g, i) => (
          <Accordion key={g.id} title={g.title} defaultOpen={i === 0} badge={<span className="font-mono text-[11px] text-slate-400">{g.items.length}</span>}>
            {g.items.map((it) => <DefaultInput key={it.id} id={it.id} unit={it.unit} label={it.label} />)}
          </Accordion>
        ))}
      </section>
    </div>
  );
}
