import { Download, Plus, Trash2 } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { TextField } from '../../components/InputField';
import { download } from '../../components/FileDrop';
import { SourceBadge, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';

interface Cls { code: string; name: string; color: string; aci: string }
const START: Cls[] = [
  { code: 'R', name: 'Residential', color: '#f5e050', aci: '2' },
  { code: 'C', name: 'Commercial', color: '#e0402e', aci: '1' },
  { code: 'I', name: 'Industrial', color: '#9b59b6', aci: '6' },
  { code: 'INS', name: 'Institutional / public', color: '#3a75c4', aci: '5' },
  { code: 'P', name: 'Parks and open space', color: '#3e9b4f', aci: '3' },
  { code: 'A', name: 'Agriculture', color: '#c7e3a1', aci: '91' },
  { code: 'G', name: 'Graveyard', color: '#8c8c8c', aci: '8' },
  { code: 'T', name: 'Roads and transport', color: '#d9d9d9', aci: '9' },
  { code: 'W', name: 'Water bodies', color: '#7fc8f8', aci: '4' },
  { code: 'V', name: 'Vacant', color: '#ffffff', aci: '7' },
];

const hexToRgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

export default function StyleLibrary() {
  const [s, set, reset] = usePersisted('style-library', { field: 'LANDUSE', classes: START });
  const up = (i: number, p: Partial<Cls>) => set({ ...s, classes: s.classes.map((c, j) => (j === i ? { ...c, ...p } : c)) });

  const qml = () => `<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>
<qgis version="3.28" styleCategories="Symbology">
 <renderer-v2 type="categorizedSymbol" attr="${s.field}" symbollevels="0" enableorderby="0">
  <categories>
${s.classes.map((c, i) => `   <category render="true" symbol="${i}" value="${c.code}" label="${c.name}"/>`).join('\n')}
  </categories>
  <symbols>
${s.classes.map((c, i) => `   <symbol type="fill" name="${i}" alpha="1"><layer class="SimpleFill"><Option type="Map"><Option name="color" type="QString" value="${hexToRgb(c.color).join(',')},255"/><Option name="outline_color" type="QString" value="35,35,35,255"/><Option name="outline_width" type="QString" value="0.15"/><Option name="style" type="QString" value="solid"/></Option></layer></symbol>`).join('\n')}
  </symbols>
 </renderer-v2>
</qgis>`;
  const scr = () => s.classes.map((c) => `-LAYER M "LU-${c.code}" C ${c.aci} "LU-${c.code}" \n`).join('') + '\n';
  const csv = () => ['code,name,hex,r,g,b,autocad_aci', ...s.classes.map((c) => [c.code, `"${c.name}"`, c.color, ...hexToRgb(c.color), c.aci].join(','))].join('\n');
  const btn = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-navy-950/[0.1] bg-white px-3 text-sm hover:bg-slate-100';

  return (
    <ToolPage id="style-library" onReset={reset}
      intro="One land use colour scheme for every map and drawing. Edit the classes and colours, then export a QGIS style (.qml), an AutoCAD layer script (.scr) that creates one layer per land use, and a CSV colour table for ArcGIS or Excel."
      inputs={<>
        <TextField label="Attribute field holding the land use code" value={s.field} onChange={(v) => set({ ...s, field: v })} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => download('fpro-landuse.qml', qml(), 'application/xml')}><Download size={15} strokeWidth={1.5} /> QGIS .qml</button>
          <button type="button" className={btn} onClick={() => download('fpro-landuse-layers.scr', scr())}><Download size={15} strokeWidth={1.5} /> AutoCAD .scr</button>
          <button type="button" className={btn} onClick={() => download('fpro-landuse-colours.csv', csv(), 'text/csv')}><Download size={15} strokeWidth={1.5} /> CSV table</button>
        </div>
        <SourceBadge source={typicalSource('Starter colours are a common convention. Match the official colour coding of your authority, e.g. the PMU coding used for LUC maps.')} />
        <p className="text-xs leading-5 text-slate-500">In AutoCAD, run the script with the SCRIPT command. In QGIS, open the layer properties, Symbology, Style, Load style.</p>
      </>}
      result={
        <section className="rounded-2xl border border-navy-950/[0.08] bg-white">
          <div className="border-b border-navy-950/[0.08] px-5 py-4 text-sm font-medium text-navy-950">Land use classes</div>
          <div className="divide-y divide-navy-950/[0.06]">
            {s.classes.map((c, i) => (
              <div key={i} className="grid grid-cols-[72px_80px_1fr_80px_36px] items-center gap-3 px-5 py-2">
                <div className="h-10 rounded-md border border-navy-950/[0.12]" style={{ background: c.color }} />
                <input aria-label="Code" value={c.code} onChange={(e) => up(i, { code: e.target.value })} className="h-9 rounded-md border border-navy-950/[0.1] px-2 font-mono text-sm" />
                <div className="flex items-center gap-2">
                  <input aria-label="Name" value={c.name} onChange={(e) => up(i, { name: e.target.value })} className="h-9 min-w-0 flex-1 rounded-md border border-navy-950/[0.1] px-2 text-sm" />
                  <input type="color" aria-label="Colour" value={c.color} onChange={(e) => up(i, { color: e.target.value })} className="h-9 w-10 rounded border border-navy-950/[0.1]" />
                </div>
                <input aria-label="AutoCAD colour index" title="AutoCAD colour index (1-255)" value={c.aci} onChange={(e) => up(i, { aci: e.target.value })} className="h-9 rounded-md border border-navy-950/[0.1] px-2 font-mono text-sm" />
                <button type="button" aria-label="Remove" onClick={() => set({ ...s, classes: s.classes.filter((_, j) => j !== i) })} className="grid h-9 place-items-center text-slate-400 hover:text-[#a50e27]"><Trash2 size={14} strokeWidth={1.5} /></button>
              </div>
            ))}
          </div>
          <div className="border-t border-navy-950/[0.08] px-5 py-3"><button type="button" onClick={() => set({ ...s, classes: [...s.classes, { code: 'X', name: 'New class', color: '#b0ada3', aci: '252' }] })} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm hover:bg-slate-100"><Plus size={15} strokeWidth={1.5} /> Add class</button></div>
        </section>
      }
    />
  );
}
