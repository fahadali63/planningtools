import { useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { unzipSync, strFromU8 } from 'fflate';
import { takeFile } from '../lib/handoff';
import { parseKML, parseGeoJSON, parseCSVPoints, type Feature } from '../calc/geo';

/** Reads a file the user picks. Everything stays in the browser; nothing is uploaded anywhere. */
export function FileDrop({ accept, onText, label = 'Choose a file or drop it here', hint }: { accept: string; onText: (text: string, name: string, bytes: Uint8Array) => void; label?: string; hint?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const read = async (f: File) => { const buf = new Uint8Array(await f.arrayBuffer()); onText(new TextDecoder().decode(buf), f.name, buf); };
  // A file dropped on the search opens here, already loaded.
  const first = useRef(onText); first.current = onText;
  useEffect(() => { const f = takeFile(accept); if (f) first.current(new TextDecoder().decode(f.bytes), f.name, f.bytes); }, [accept]);
  return (
    <div data-drop
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) read(f); }}
      className={`rounded-[20px] border-2 border-dashed p-6 text-center transition-colors duration-150 ${over ? 'border-coral bg-coral-soft' : 'border-slate-300 bg-slate-50'}`}>
      <button type="button" onClick={() => ref.current?.click()} className="inline-flex h-11 items-center gap-2 rounded-full bg-navy-950 px-5 text-sm font-semibold text-white hover:bg-navy-700"><Upload size={15} strokeWidth={1.5} /> {label}</button>
      {hint && <div className="mt-3 text-[13px] text-slate-600">{hint}</div>}
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ''; }} />
    </div>
  );
}

/** Turns KML, KMZ, GeoJSON or CSV bytes into features. */
export function readGeoFile(name: string, text: string, bytes: Uint8Array): Feature[] {
  const ext = name.toLowerCase().split('.').pop();
  if (ext === 'kmz') {
    const files = unzipSync(bytes);
    const kml = Object.keys(files).find((k) => k.toLowerCase().endsWith('.kml'));
    if (!kml) throw new Error('No .kml file inside this KMZ.');
    return parseKML(strFromU8(files[kml]));
  }
  if (ext === 'kml') return parseKML(text);
  if (ext === 'geojson' || ext === 'json') return parseGeoJSON(text);
  if (ext === 'csv') return parseCSVPoints(text);
  throw new Error('Use a .kml, .kmz, .geojson or .csv file.');
}

export function download(name: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
