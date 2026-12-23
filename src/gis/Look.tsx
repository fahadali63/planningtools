import { NumberField, SelectField } from '../components/InputField';
import { Toggle } from '../components/ui';
import type { Feature } from '../calc/geo';
import { useDefault } from '../store/settings';
import { HOW, isNumber, moments, type How, type Look as Style } from './style';

const NAME = '\u0000name';
/** Colours, labels, 3D and time for the layer in use. */
export function Look({ layer, fields, onChange }: { layer: Style & { name: string; feats: Feature[] }; fields: string[]; onChange: (p: Partial<Style>) => void }) {
  const storey = useDefault('gis_storey'), pick = fields.map((f) => ({ value: f, label: f })), none = { value: '', label: 'Nothing' }, isNum = !!layer.by && isNumber(layer.feats, layer.by), areas = layer.feats.some((f) => f.type === 'Polygon'), time = layer.when ? moments(layer.feats, layer.when) : [], now = Math.max(0, time.indexOf(layer.now ?? time[0]));
  return <section className="space-y-3 border-b border-slate-200 p-5"><h2 className="truncate text-sm font-semibold">Look of {layer.name}</h2>
    <SelectField label="Colour by" value={layer.by ?? ''} onChange={(v) => onChange({ by: v || undefined, how: v && !isNumber(layer.feats, v) ? 'kinds' : layer.how === 'kinds' ? 'equal' : layer.how })} options={[{ value: '', label: 'One colour' }, ...pick]} />
    {isNum && <SelectField label="Classes" value={layer.how ?? 'equal'} onChange={(v) => onChange({ how: v as How })} options={HOW} />}
    <SelectField label="Label" value={layer.label ?? ''} onChange={(v) => onChange({ label: v || undefined })} options={[none, { value: NAME, label: 'Name' }, ...pick]} />
    <label className="block text-[13px]">Line width<input type="range" min="0.5" max="10" step="0.5" value={layer.width ?? 1.5} onChange={(e) => onChange({ width: Number(e.target.value) })} className="mt-1 w-full accent-[#f25c54]" /></label>
    <label className="block text-[13px]">Strength<input type="range" min="10" max="100" value={layer.clear ?? 100} onChange={(e) => onChange({ clear: Number(e.target.value) })} className="mt-1 w-full accent-[#f25c54]" /></label>
    {areas && <SelectField label="Height in 3D from" value={layer.tall ?? ''} onChange={(v) => onChange({ tall: v || undefined, times: /level|storey|floor/i.test(v) ? storey : 1 })} options={[none, ...pick]} />}
    {layer.tall && <NumberField label="Metres for each unit" unit="m" value={String(layer.times ?? 1)} onChange={(v) => Number(v) > 0 && onChange({ times: Number(v) })} help={/level|storey|floor/i.test(layer.tall) ? 'Typical value, verify for your project' : 'Turn on 3D at the top of the map to see it'} />}
    <SelectField label="Time from" value={layer.when ?? ''} onChange={(v) => onChange({ when: v || undefined, now: undefined })} options={[none, ...pick]} />
    {layer.when && time.length > 0 && <div className="space-y-2"><label className="block text-[13px]">Showing <b className="num">{time[now]}</b><input type="range" min={0} max={time.length - 1} value={now} aria-valuetext={time[now]} onChange={(e) => onChange({ now: time[Number(e.target.value)] })} className="mt-1 w-full accent-[#f25c54]" /></label><div className="flex items-center justify-between text-[13px]"><span>Also everything before it</span><Toggle checked={!!layer.upTo} onChange={(x) => onChange({ upTo: x })} label="Also everything before it" /></div></div>}
  </section>;
}
