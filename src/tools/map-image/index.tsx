import { useEffect, useRef, useState } from 'react';
import { zipSync, strToU8 } from 'fflate';
import maplibregl from 'maplibre-gl';
import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { dataSource, formulaSource } from '../../components/SourceBadge';
import { Segmented, SelectField } from '../../components/InputField';
import { Pill } from '../../components/ui';
import { LandMap, START, type Area } from '../../components/LandMap';
import { mercator, worldFile, WEB_MERCATOR } from '../../calc/mapArt';
import { jpegOf, paperOptions, picturePdf, place, type Paper } from '../../lib/print';
import { save } from '../../lib/landOutput';
import { fmt } from '../../lib/format';

const LOOKS = [{ value: 'positron', label: 'Light' }, { value: 'bright', label: 'Colour' }, { value: 'liberty', label: 'Detailed' }, { value: 'dark', label: 'Dark' }];
interface Done { url: string; png: Uint8Array; w: number; h: number; res: number; world: string; look: string }

export default function MapImage() {
  const [area, setArea] = useState<Area>(START), [look, setLook] = useState('bright'), [size, setSize] = useState('4000'), [text, setText] = useState('2');
  const [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [done, setDone] = useState<Done | null>(null), box = useRef<HTMLDivElement>(null), url = useRef('');
  useEffect(() => () => URL.revokeObjectURL(url.current), []);
  const [paper, setPaper] = useState<Paper>('A3');
  const pdf = async () => { setErr(null); setBusy('Writing the PDF'); try { const im = await createImageBitmap(new Blob([done!.png as BlobPart])), c = new OffscreenCanvas(done!.w, done!.h); c.getContext('2d')!.drawImage(im, 0, 0); im.close(); save(`${name}_${paper}.pdf`, await picturePdf(await jpegOf(c), done!.w, done!.h, paper), 'application/pdf'); } catch (e) { setErr((e as Error).message); } setBusy(null); };
  const go = async () => {
    setErr(null); setDone(null); setBusy('Drawing the map'); let m: maplibregl.Map | null = null;
    const [w, s, e, n] = area.box, [x0, y0] = mercator([w, s]), [x1, y1] = mercator([e, n]), wide = x1 - x0 >= y1 - y0, long = +size, W = wide ? long : Math.round((long * (x1 - x0)) / (y1 - y0)), H = wide ? Math.round((long * (y1 - y0)) / (x1 - x0)) : long, k = +text;
    try {
      const el = box.current!; el.style.width = `${W / k}px`; el.style.height = `${H / k}px`;
      m = new maplibregl.Map({ container: el, style: `https://tiles.openfreemap.org/styles/${look}`, interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: k, maxCanvasSize: [8192, 8192], canvasContextAttributes: { preserveDrawingBuffer: true }, bounds: area.box, fitBoundsOptions: { padding: 0 }, minZoom: 0 });
      await new Promise<void>((ok, no) => { const t = setTimeout(() => no(new Error('The street map took too long to load. Try a smaller picture or area.')), 60000); m!.once('idle', () => { clearTimeout(t); ok(); }); m!.on('error', (ev) => { if (!m!.isStyleLoaded()) { clearTimeout(t); no(new Error(`The street map could not be loaded. Check your internet connection. (${ev.error?.message ?? 'no answer'})`)); } }); });
      const src = m.getCanvas(), b = m.getBounds(), c = new OffscreenCanvas(src.width, src.height), x = c.getContext('2d')!; x.drawImage(src, 0, 0);
      const f = Math.max(11, Math.round(src.width / 220)), note = '© OpenStreetMap contributors, OpenFreeMap, © OpenMapTiles'; x.font = `500 ${f}px "Plus Jakarta Sans Variable", sans-serif`; const tw = x.measureText(note).width; x.fillStyle = 'rgba(255,255,255,.82)'; x.fillRect(src.width - tw - f * 1.4, src.height - f * 1.9, tw + f * 1.4, f * 1.9); x.fillStyle = '#0f0f11'; x.fillText(note, src.width - tw - f * 0.7, src.height - f * 0.6);
      const blob = await c.convertToBlob({ type: 'image/png' }), a = mercator([b.getWest(), b.getSouth()]), z = mercator([b.getEast(), b.getNorth()]);
      URL.revokeObjectURL(url.current); url.current = URL.createObjectURL(blob);
      setDone({ url: url.current, png: new Uint8Array(await blob.arrayBuffer()), w: src.width, h: src.height, res: ((z[0] - a[0]) / src.width) * Math.cos((((s + n) / 2) * Math.PI) / 180), world: worldFile([a[0], a[1], z[0], z[1]], src.width, src.height), look: LOOKS.find((l) => l.value === look)!.label });
    } catch (e2) { setErr((e2 as Error).message); }
    m?.remove(); setBusy(null);
  };
  const name = `${(area.name ?? 'FPro').replace(/\W+/g, '_')}_map`;
  return (
    <ToolPage id="map-image"
      intro="Makes one large picture of the street map for any area, sharp enough to print, with the small files that let QGIS, ArcGIS and AutoCAD Map put it in the right place. This tool needs the internet."
      inputs={<>
        <LandMap area={area} onArea={(a) => { setArea(a); setDone(null); }} busy={busy} />
        <Segmented label="Map style" value={look} onChange={setLook} options={LOOKS} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Picture size, long side" value={size} onChange={setSize} options={[['2000', '2,000 pixels, for slides'], ['4000', '4,000 pixels, for A4'], ['6000', '6,000 pixels, for A3'], ['8000', '8,000 pixels, for A2, A1 and A0']].map(([value, label]) => ({ value, label }))} />
          <SelectField label="Text and line size" value={text} onChange={setText} options={[{ value: '1', label: 'Small, most detail' }, { value: '2', label: 'Medium' }, { value: '3', label: 'Large, fewer names' }]} />
        </div>
        <Pill onClick={go} kind="accent" arrow disabled={!!busy}>{busy ? 'Working' : 'Make the picture'}</Pill>
        <div aria-hidden className="pointer-events-none fixed left-[-20000px] top-0"><div ref={box} /></div>
      </>}
      result={<>
        {done && <section className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7"><img src={done.url} alt="The map picture" className="paper w-full rounded-[20px]" /><div className="no-print mt-5 flex flex-wrap items-end gap-2"><SelectField<Paper> className="w-56" label="Paper for the PDF" value={paper} onChange={setPaper} options={paperOptions} /><Pill onClick={pdf} disabled={!!busy}>Download PDF</Pill><Pill kind="secondary" onClick={() => save(`${name}.png`, done.png, 'image/png')}>Download PNG</Pill><Pill kind="secondary" onClick={() => save(`${name}.zip`, zipSync({ [`${name}.png`]: [done.png, { level: 0 }], [`${name}.pgw`]: strToU8(done.world), [`${name}.prj`]: strToU8(WEB_MERCATOR) }), 'application/zip')}>Download for QGIS (zip)</Pill></div></section>}
        <div className="mt-5"><ResultCard title="Map picture" fileName="fpro-map-image" error={err} empty={done ? null : busy ? 'Drawing the map.' : 'Pick an area and press Make the picture.'}
          inputs={[{ label: 'West, south, east, north', value: area.box.map((v) => v.toFixed(4)).join(', ') }]}
          results={done ? [{ label: 'Picture size', value: `${fmt(done.w, 0)} × ${fmt(done.h, 0)}`, unit: 'pixels', primary: true }, { label: 'Each pixel on the ground', value: done.res, unit: 'm', digits: 2 }, { label: 'Largest print at 300 dpi', value: `${fmt((done.w / 300) * 2.54, 1)} × ${fmt((done.h / 300) * 2.54, 1)}`, unit: 'cm' }, { label: `Sharpness on ${paper}`, value: place(done.w, done.h, paper).dpi, unit: 'dpi', digits: 0, note: '150 or more is good for a wall map' }, { label: 'Style', value: done.look }] : []}
          method="Standard formula: Web Mercator projection and world file" formula={['x = R × longitude, y = R × ln(tan(π/4 + latitude/2))', 'pixel on the ground = pixel in Web Mercator × cos(latitude)']}
          sources={[dataSource('© OpenStreetMap contributors, ODbL. Map tiles by OpenFreeMap, design © OpenMapTiles'), formulaSource('EPSG:3857. The idea of one joined map picture follows mapCreator by Jev Kuznetsov (BSD licence)')]}
          assumptions={['Keep the credit line in the corner when you publish the picture.', 'The coordinate system is Web Mercator (EPSG:3857). Distances measured in it are too long by 1 / cos(latitude), so measure in UTM.', 'OpenStreetMap is made by volunteers. Check names and roads that matter.']} /></div>
      </>} />
  );
}
