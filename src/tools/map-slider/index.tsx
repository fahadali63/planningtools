import { useState } from 'react';
import { ToolPage } from '../../components/ToolPage';
import { TextField } from '../../components/InputField';
import { FileDrop } from '../../components/FileDrop';

export default function MapSlider() {
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [la, setLa] = useState('1950s map');
  const [lb, setLb] = useState('Today');
  const [pos, setPos] = useState(50);
  const [mode, setMode] = useState<'swipe' | 'fade'>('swipe');
  const url = (bytes: Uint8Array, n: string) => URL.createObjectURL(new Blob([bytes], { type: n.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg' }));
  return (
    <ToolPage id="map-slider"
      intro="Compare an old map (a Survey of Pakistan sheet, a colonial plan, an old satellite image) with a recent one. Load two images of the same area at the same extent, then swipe or fade between them to see what changed. Align them first in QGIS (Georeferencer) and export both at the same extent."
      inputs={<>
        <FileDrop accept=".png,.jpg,.jpeg" onText={(_t, n, bytes) => setA(url(bytes, n))} label="Older image" />
        <TextField label="Label" value={la} onChange={setLa} />
        <FileDrop accept=".png,.jpg,.jpeg" onText={(_t, n, bytes) => setB(url(bytes, n))} label="Newer image" />
        <TextField label="Label" value={lb} onChange={setLb} />
        <div className="flex gap-2">{(['swipe', 'fade'] as const).map((m) => <button key={m} type="button" onClick={() => setMode(m)} className={`h-8 rounded-md border px-3 text-sm ${mode === m ? 'border-navy-950 bg-navy-950 text-paper' : 'border-navy-950/[0.1]'}`}>{m === 'swipe' ? 'Swipe' : 'Fade'}</button>)}</div>
      </>}
      result={<figure className="rounded-2xl border border-navy-950/[0.08] bg-white p-5">
        <figcaption className="mb-3 flex items-baseline justify-between text-sm"><span className="font-medium text-navy-950">{la}</span><span className="font-mono text-xs text-slate-500">{pos}%</span><span className="font-medium text-navy-950">{lb}</span></figcaption>
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-slate-100">
          {a ? <img src={a} alt={la} className="absolute inset-0 h-full w-full object-contain" /> : <div className="absolute inset-0 grid place-items-center text-sm text-slate-500">Load the older image</div>}
          {b && <img src={b} alt={lb} className="absolute inset-0 h-full w-full object-contain" style={mode === 'swipe' ? { clipPath: `inset(0 0 0 ${pos}%)` } : { opacity: pos / 100 }} />}
          {b && mode === 'swipe' && <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-gold-500" style={{ left: `${pos}%` }} />}
        </div>
        <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="mt-4 w-full accent-[#f2b92b]" aria-label="Swipe position" />
        <p className="mt-2 text-xs text-slate-500">Images stay in this browser; nothing is uploaded.</p>
      </figure>}
    />
  );
}
