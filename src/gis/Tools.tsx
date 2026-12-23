import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { NumberField, SelectField, TextField } from '../components/InputField';
import { Pill, Toggle } from '../components/ui';
import { OPS, type Op, type Param, type Value } from '../engine/gis';
import { OSM_LAYERS } from '../lib/landData';
import type { Feature } from '../calc/geo';

export interface Ask { op: Op; a?: string; b?: string; params: Record<string, Value> }
interface Props { layers: { id: string; name: string; feats: Feature[] }[]; grids: { id: string; name: string }[]; active: string; area: string; busy: boolean; picking: string | null; onPick: (name: string | null, done?: (at: string) => void) => void; onRun: (q: Ask) => void }

// The Satellite and Area tabs already offer these two, with more choices.
const LIST = OPS.filter((o) => o.id !== 'satellite' && o.id !== 'bounds'), GROUPS = [...new Set(LIST.map((o) => o.group))];
const fieldsOf = (f?: Feature[]) => (f ? [...new Set(f.slice(0, 3000).flatMap((x) => Object.keys(x.props)))] : []);

/** A form for every GIS tool, built from the engine's own list. It only collects the choices. */
export function Tools({ layers, grids, active, area, busy, picking, onPick, onRun }: Props) {
  const [id, setId] = useState('buffer'), [from, setFrom] = useState<Record<string, string>>({}), [vals, setVals] = useState<Record<string, string>>({});
  const o = LIST.find((x) => x.id === id)!, set = (k: string, v: string) => setVals((s) => ({ ...s, [`${id}.${k}`]: v }));
  const options = (takes: 'layer' | 'grid') => (takes === 'grid' ? grids : layers);
  const slot = (k: 'a' | 'b'): string | undefined => { const s = o.slots.find((x) => x.key === k); if (!s) return undefined; const l = options(s.takes), want = from[`${s.takes}.${k}`]; if (l.some((x) => x.id === want)) return want; if (s.optional) return undefined; if (k === 'a') return l.find((x) => x.id === active)?.id ?? l.at(-1)?.id; const a = slot('a'); return (l.find((x) => x.id !== a) ?? l[0])?.id; };
  const feats = (k: 'a' | 'b') => layers.find((l) => l.id === slot(k))?.feats, val = (p: Param) => { const v = vals[`${id}.${p.key}`], list = p.kind === 'field' ? fieldsOf(feats(p.of ?? 'a')) : null; if (list) return v && list.includes(v) ? v : p.optional ? '' : list[0] ?? ''; return v ?? String(p.start ?? ''); };
  const missing = o.slots.filter((s) => !s.optional && !options(s.takes).length), places = o.params.some((p) => p.kind === 'place' && !val(p));
  const go = () => onRun({ op: o, a: slot('a'), b: slot('b'), params: Object.fromEntries(o.params.map((p) => [p.key, p.kind === 'yes' ? val(p) === 'true' : val(p)])) });
  return <section className="space-y-3 p-5"><h2 className="text-sm font-semibold">Map tools</h2>
    <label className="block"><span className="mb-1.5 block text-[13px] font-medium">Tool</span><select aria-label="Tool" value={id} onChange={(e) => { setId(e.target.value); onPick(null); }} className="h-12 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm">{GROUPS.map((g) => <optgroup key={g} label={g}>{LIST.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}</select></label>
    <p className="text-[13px] text-slate-600">{o.about}</p>
    {o.slots.map((s) => (options(s.takes).length ? <SelectField key={s.key} label={s.name} value={slot(s.key) ?? ''} onChange={(v) => setFrom((f) => ({ ...f, [`${s.takes}.${s.key}`]: v }))} options={[...(s.optional ? [{ value: '', label: 'None' }] : []), ...options(s.takes).map((l) => ({ value: l.id, label: l.name }))]} /> : null))}
    {missing.map((s) => <p key={s.key} className="text-[13px] text-slate-600">{s.takes === 'grid' ? (s.name === 'Heights' ? 'This needs heights. Choose the tool Heights under Get data first, or open a GeoTIFF from the Layers tab.' : 'This needs a raster. Open a GeoTIFF from the Layers tab, choose Heights or Land cover under Get data, or keep a satellite layer.') : 'Add a layer first, from the Layers tab.'}</p>)}
    {o.params.map((p) => { const v = val(p), name = p.optional && p.kind !== 'field' ? `${p.name} (optional)` : p.name;
      if (o.id === 'osm') return <SelectField key={p.key} label={p.name} value={v} onChange={(x) => set(p.key, x)} options={OSM_LAYERS.map((l) => ({ value: l.id, label: l.name }))} />;
      if (p.kind === 'choice') return <SelectField key={p.key} label={name} value={v} onChange={(x) => set(p.key, x)} options={p.choices!.map(([value, label]) => ({ value, label }))} />;
      if (p.kind === 'field') return <SelectField key={p.key} label={name} value={v} onChange={(x) => set(p.key, x)} options={[...(p.optional ? [{ value: '', label: 'Nothing' }] : []), ...fieldsOf(feats(p.of ?? 'a')).map((f) => ({ value: f, label: f }))]} />;
      if (p.kind === 'yes') return <div key={p.key} className="flex items-center justify-between text-[13px]"><span>{name}</span><Toggle checked={v === 'true'} onChange={(x) => set(p.key, String(x))} label={name} /></div>;
      if (p.kind === 'place') return <div key={p.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]"><span className="font-semibold">{p.name}</span><button type="button" aria-pressed={picking === p.name} onClick={() => (picking === p.name ? onPick(null) : onPick(p.name, (at) => set(p.key, at)))} className={`inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 px-4 font-semibold ${picking === p.name ? 'bg-coral-soft' : 'bg-white hover:bg-slate-100'}`}><MapPin size={15} strokeWidth={1.75} />{picking === p.name ? 'Click on the map' : v ? 'Choose again' : 'Choose on the map'}</button>{v && <span className="num text-slate-600">{v.split(', ').reverse().join(', ')}</span>}</div>;
      if (p.kind === 'number') return <NumberField key={p.key} label={name} unit={p.unit || undefined} value={v} onChange={(x) => set(p.key, x)} min={id === 'buffer' ? -100000 : 0} allowEmpty={p.optional} />;
      return <TextField key={p.key} label={name} value={v} onChange={(x) => set(p.key, x)} />; })}
    {o.area && <p className="text-[13px] text-slate-600">Area: <b className="text-navy-950">{area}</b></p>}
    <Pill kind="accent" small onClick={go} disabled={busy || !!missing.length || places}>Run</Pill>
    <p className="text-[12px] leading-5 text-slate-600">{o.online ? 'This tool uses the internet and sends only the area. ' : 'Everything stays on your device. '}Method: {o.method}.</p>
  </section>;
}
