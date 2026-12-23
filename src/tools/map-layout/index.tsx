import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Plus, Trash2 } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { TextField, SelectField } from '../../components/InputField';
import { FileDrop } from '../../components/FileDrop';
import { North, lbl, lblInk, INK } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { PAPERS, type Paper } from '../../lib/print';

export default function MapLayout() {
  const [img, setImg] = useState<string | null>(null);
  const [s, set, reset] = usePersisted('map-layout', {
    title: 'Existing land use', project: 'Master Plan', client: '', drawnBy: '', date: new Date().toISOString().slice(0, 10), sheet: 'P-02', scale: '1:5,000', paper: 'a3',
    legend: [{ c: '#f2d94e', t: 'Residential' }, { c: '#d9472b', t: 'Commercial' }, { c: '#3b8a4a', t: 'Parks and open space' }, { c: '#4a78b5', t: 'Institutional' }],
  });
  const load = (_t: string, n: string, bytes: Uint8Array) => {
    const ext = n.toLowerCase().split('.').pop();
    const type = ext === 'png' ? 'image/png' : ext === 'svg' ? 'image/svg+xml' : 'image/jpeg';
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    setImg(url);
  };
  const [mh, mw] = PAPERS[s.paper.toUpperCase() as Paper], W = s.paper === 'a4' ? 842 : 1190, H = s.paper === 'a4' ? 595 : 842, tb = 230, m = 24;

  const sheet = (
          <svg viewBox={`0 0 ${W} ${H}`} className="paper h-auto w-full" role="img" aria-label={`Map sheet ${s.title}`}>
            <rect x={m / 2} y={m / 2} width={W - m} height={H - m} fill="#fff" stroke={INK} strokeWidth={1.5} />
            <rect x={m} y={m} width={W - 2 * m - tb} height={H - 2 * m} fill="#f3f3f4" stroke={INK} strokeWidth={0.75} />
            {img ? <image href={img} x={m + 4} y={m + 4} width={W - 2 * m - tb - 8} height={H - 2 * m - 8} preserveAspectRatio="xMidYMid meet" />
              : <text x={(W - tb) / 2} y={H / 2} textAnchor="middle" style={lbl}>map image goes here</text>}
            <g transform={`translate(${W - m - tb},${m})`}>
              <rect width={tb} height={H - 2 * m} fill="#fff" stroke={INK} strokeWidth={0.75} />
              <text x={14} y={34} style={{ fontFamily: 'Plus Jakarta Sans Variable, sans-serif', fontSize: 20, fill: INK }}>{s.title}</text>
              <text x={14} y={56} style={lbl}>{s.project}</text>
              <North x={tb - 34} y={110} size={22} />
              <text x={14} y={104} style={lblInk}>Scale</text>
              <text x={14} y={120} style={lbl}>{s.scale}</text>
              <line x1={0} y1={150} x2={tb} y2={150} stroke={INK} strokeWidth={0.5} />
              <text x={14} y={174} style={lblInk}>Legend</text>
              {s.legend.map((l, i) => (<g key={i} transform={`translate(14,${188 + i * 22})`}><rect width={18} height={12} fill={l.c} stroke={INK} strokeWidth={0.5} /><text x={26} y={10} style={{ ...lbl, fill: INK }}>{l.t}</text></g>))}
              <g transform={`translate(0,${H - 2 * m - 150})`}>
                <line x1={0} y1={0} x2={tb} y2={0} stroke={INK} strokeWidth={0.5} />
                {[['Client', s.client], ['Drawn by', s.drawnBy], ['Date', s.date], ['Sheet', s.sheet]].map(([k, v], i) => (
                  <g key={k} transform={`translate(14,${24 + i * 26})`}><text style={lbl}>{k}</text><text x={70} style={lblInk}>{v || '-'}</text></g>
                ))}
                <text x={14} y={128} style={{ ...lbl, fontSize: 9 }}>Advisory. Planning-level map.<tspan x={14} dy={12}>Verify on site.</tspan></text>
              </g>
            </g>
          </svg>
  );
  return (
    <ToolPage id="map-layout" onReset={reset}
      intro="Put a map image (exported from QGIS, ArcGIS, Google Earth or AutoCAD) on a titled sheet with a north arrow, scale note, legend and title block, then print or save as PDF. A quick way to make consistent sheets for a report or submission."
      inputs={<>
        <FileDrop accept=".png,.jpg,.jpeg,.svg" onText={load} label="Choose map image" hint="PNG, JPG or SVG" />
        <TextField label="Map title" value={s.title} onChange={(v) => set({ ...s, title: v })} />
        <TextField label="Project" value={s.project} onChange={(v) => set({ ...s, project: v })} />
        <TextField label="Client / authority" value={s.client} onChange={(v) => set({ ...s, client: v })} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Drawn by" value={s.drawnBy} onChange={(v) => set({ ...s, drawnBy: v })} />
          <TextField label="Date" value={s.date} onChange={(v) => set({ ...s, date: v })} />
          <TextField label="Sheet no." value={s.sheet} onChange={(v) => set({ ...s, sheet: v })} />
          <TextField label="Scale note" value={s.scale} onChange={(v) => set({ ...s, scale: v })} />
        </div>
        <SelectField label="Paper" value={s.paper} onChange={(v) => set({ ...s, paper: v })} options={(Object.keys(PAPERS) as Paper[]).map((v) => ({ value: v.toLowerCase(), label: `${v} landscape, ${PAPERS[v][1]} × ${PAPERS[v][0]} mm` }))} help="In the print window choose Save as PDF. In the FPro app for Windows use the menu FPro, Save page as PDF. A print shop can print A0 from that file." />
        <div className="space-y-2">
          <div className="text-xs text-slate-500">Legend</div>
          {s.legend.map((l, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="color" aria-label="Colour" value={l.c} onChange={(e) => set({ ...s, legend: s.legend.map((x, j) => (j === i ? { ...x, c: e.target.value } : x)) })} className="h-9 w-10 rounded border border-navy-950/[0.1]" />
              <input aria-label="Legend text" value={l.t} onChange={(e) => set({ ...s, legend: s.legend.map((x, j) => (j === i ? { ...x, t: e.target.value } : x)) })} className="h-9 flex-1 rounded-md border border-navy-950/[0.1] px-2 text-sm" />
              <button type="button" aria-label="Remove" onClick={() => set({ ...s, legend: s.legend.filter((_, j) => j !== i) })} className="grid h-9 w-8 place-items-center text-slate-400 hover:text-bad"><Trash2 size={14} strokeWidth={1.5} /></button>
            </div>
          ))}
          <button type="button" onClick={() => set({ ...s, legend: [...s.legend, { c: '#b8b8bd', t: 'New class' }] })} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm hover:bg-slate-100"><Plus size={15} strokeWidth={1.5} /> Add legend item</button>
        </div>
      </>}
      result={<div>
        {createPortal(<div className="sheet-print" style={{ width: `${mw}mm`, height: `${mh}mm` }}><style>{`.sheet-print{display:none}@media print{@page{size:${mw}mm ${mh}mm;margin:0}#root{display:none!important}.sheet-print{display:block;overflow:hidden}.sheet-print svg{width:100%;height:100%}}`}</style>{sheet}</div>, document.body)}
        <div className="no-print mb-3 flex justify-end"><button type="button" onClick={() => window.print()} className="inline-flex h-9 items-center gap-2 rounded-full bg-navy-950 px-3 text-sm text-paper"><Printer size={15} strokeWidth={1.5} /> Print or save as PDF</button></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          {sheet}
        </div>
      </div>}
    />
  );
}
