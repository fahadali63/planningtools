import { useEffect, useMemo, useRef, useState } from 'react';
import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { dataSource, formulaSource } from '../../components/SourceBadge';
import { NumberField, SelectField, TextField } from '../../components/InputField';
import { Pill, Toggle } from '../../components/ui';
import { LandMap, START, type Area } from '../../components/LandMap';
import { osm, OSM_LAYERS, type Box } from '../../lib/landData';
import { save } from '../../lib/landOutput';
import { jpegOf } from '../../lib/print';
import { fitBox, mercator, posterShapes, SCHEMES, type Scheme } from '../../calc/mapArt';
import type { Feature, LngLat } from '../../calc/geo';
import { fmt } from '../../lib/format';

const PAPER: Record<string, [number, number]> = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189], Square: [300, 300] };
const W = 1000, FONT = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", Arial, sans-serif';
interface Got { box: Box; water: Feature[]; green: Feature[]; road: Feature[] }
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export default function MapPoster() {
  const [area, setArea] = useState<Area>(START), [paper, setPaper] = useState('A3'), [turn, setTurn] = useState('portrait'), [streets, setStreets] = useState(true), [cut, setCut] = useState(true);
  const [colors, setColors] = useState<Scheme>(SCHEMES[0]), [title, setTitle] = useState('Lahore'), [sub, setSub] = useState('Pakistan'), [thick, setThick] = useState('1');
  const [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [got, setGot] = useState<Got | null>(null), cv = useRef<HTMLCanvasElement>(null), run = useRef(0);
  const [pw, ph] = turn === 'portrait' ? PAPER[paper] : [...PAPER[paper]].reverse() as [number, number], H = Math.round((W * ph) / pw), foot = title || sub ? Math.round(Math.min(W, H) * 0.17) : 40, m = 40, mw = W - 2 * m, mh = H - m - foot;
  const lock = (f: () => void) => { run.current++; setGot(null); setBusy(null); f(); };
  const go = async () => {
    const me = ++run.current, say = (t: string) => { if (me === run.current) setBusy(t); }, box = fitBox(area.box, mw / mh); setErr(null); setGot(null);
    try {
      const L = (id: string) => OSM_LAYERS.find((x) => x.id === id)!, big = '^(motorway|trunk|primary|secondary|tertiary)(_link)?$', all = '^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service)(_link)?$';
      const road = await osm({ ...L('roads'), q: [`way["highway"~"${streets ? all : big}"]`] }, box, say), water = await osm(L('water'), box, say), green = await osm(L('green'), box, say);
      if (me !== run.current) return; if (!road.length) throw new Error('OpenStreetMap has no roads here.'); setGot({ box, road, water, green });
    } catch (e) { if (me === run.current) setErr((e as Error).message); } if (me === run.current) setBusy(null);
  };
  const shapes = useMemo(() => (got ? posterShapes(got, got.box, mw, mh, +thick || 1) : []), [got, mw, mh, thick]);
  const edge = useMemo(() => { if (!got || !area.shape || !cut) return ''; const [x0, y0] = mercator([got.box[0], got.box[1]]), [x1, y1] = mercator([got.box[2], got.box[3]]); return area.shape.flatMap((f) => (f.coords as LngLat[][]).map((r) => `M${r.map((p) => { const [x, y] = mercator(p); return `${(((x - x0) / (x1 - x0)) * mw).toFixed(1)} ${(((y1 - y) / (y1 - y0)) * mh).toFixed(1)}`; }).join('L')}Z`)).join(''); }, [got, area.shape, cut, mw, mh]);
  const lat = (area.box[1] + area.box[3]) / 2, lon = (area.box[0] + area.box[2]) / 2, place = `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? 'S' : 'N'}   ${Math.abs(lon).toFixed(4)}° ${lon < 0 ? 'W' : 'E'}`, credit = 'Map data © OpenStreetMap contributors', big = Math.min(W, H) * 0.062, small = big * 0.34;
  const words: [string, number, number, number, number, number][] = got ? [[title.toUpperCase(), W / 2, H - foot + big * 1.25, big, 700, big * 0.18], [sub.toUpperCase(), W / 2, H - foot + big * 1.95, small, 500, small * 0.3], [title || sub ? place : '', W / 2, H - foot + big * 2.45, small * 0.75, 500, 1]] : [];
  const draw = (c: HTMLCanvasElement | OffscreenCanvas, k: number) => {
    c.width = Math.round(W * k); c.height = Math.round(H * k); const x = c.getContext('2d') as CanvasRenderingContext2D; x.scale(k, k); x.fillStyle = colors.page; x.fillRect(0, 0, W, H); x.save(); x.translate(m, m); x.beginPath(); x.rect(0, 0, mw, mh); x.clip(); if (edge) x.clip(new Path2D(edge), 'evenodd'); x.lineCap = x.lineJoin = 'round';
    for (const s of shapes) { const p = new Path2D(s.d), col = colors[s.kind]; if (s.width) { x.strokeStyle = col; x.lineWidth = s.width; x.stroke(p); } else { x.fillStyle = col; x.fill(p, 'evenodd'); } } x.restore();
    x.fillStyle = colors.road; x.textAlign = 'center'; for (const [t, X, Y, s, w, ls] of words) { x.font = `${w} ${s}px ${FONT}`; x.letterSpacing = `${ls}px`; x.fillText(t, X, Y, W - 2 * m); } x.letterSpacing = '0px'; x.globalAlpha = 0.6; x.font = `500 9px ${FONT}`; x.textAlign = 'right'; x.fillText(credit, W - m, H - 14);
  };
  const paint = useRef(draw); paint.current = draw;
  useEffect(() => { if (got && cv.current) document.fonts.ready.then(() => cv.current && paint.current(cv.current, 1.6)); }, [got, shapes, edge, colors, title, sub, H]);
  const svg = () => `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}mm" height="${ph}mm" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${colors.page}"/><clipPath id="a"><rect width="${mw}" height="${mh}"/></clipPath>${edge ? `<clipPath id="b"><path clip-rule="evenodd" d="${edge}"/></clipPath>` : ''}<g transform="translate(${m} ${m})" clip-path="url(#a)"><g${edge ? ' clip-path="url(#b)"' : ''} stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd">${shapes.map((s) => (s.width ? `<path fill="none" stroke="${colors[s.kind]}" stroke-width="${s.width}" d="${s.d}"/>` : `<path fill="${colors[s.kind]}" d="${s.d}"/>`)).join('')}</g></g><g fill="${colors.road}" font-family="Plus Jakarta Sans, Arial, sans-serif" text-anchor="middle">${words.map(([t, X, Y, s, w, ls]) => `<text x="${X}" y="${Y}" font-size="${s}" font-weight="${w}" letter-spacing="${ls}">${esc(t)}</text>`).join('')}<text x="${W - m}" y="${H - 14}" font-size="9" opacity=".6" text-anchor="end">${credit}</text></g></svg>`;
  const dpi = { A2: 200, A1: 200, A0: 150 }[paper] ?? 300, px = [Math.round((pw / 25.4) * dpi), Math.round((ph / 25.4) * dpi)], name = `${(title || 'poster').replace(/\W+/g, '_')}_${colors.name}_${paper}`;
  const png = async () => { const c = new OffscreenCanvas(1, 1); draw(c, px[0] / W); const b = await c.convertToBlob({ type: 'image/png' }); save(`${name}.png`, new Uint8Array(await b.arrayBuffer()), 'image/png'); };
  const pdf = async () => { setBusy('Writing the PDF'); try { const c = new OffscreenCanvas(1, 1), { jsPDF } = await import('jspdf'); draw(c, px[0] / W); const d = new jsPDF({ orientation: pw > ph ? 'landscape' : 'portrait', unit: 'mm', format: [pw, ph] }); d.addImage(await jpegOf(c), 'JPEG', 0, 0, pw, ph); save(`${name}.pdf`, new Uint8Array(d.output('arraybuffer')), 'application/pdf'); } catch (e) { setErr((e as Error).message); } setBusy(null); };
  const [kx] = [(area.box[2] - area.box[0]) * 111.32 * Math.cos((lat * Math.PI) / 180)], tooBig = kx > (streets ? 25 : 60);
  return (
    <ToolPage id="map-poster"
      intro="Turns the roads, water and parks of any place into a clean poster for a presentation board, a report cover or a wall. Pick an area or open a boundary, choose colours and download it for print. This tool needs the internet to fetch the map."
      inputs={<>
        <LandMap area={area} onArea={(a) => lock(() => setArea(a))} busy={busy} />
        <div className="grid gap-4 sm:grid-cols-2"><TextField label="Title" value={title} onChange={setTitle} /><TextField label="Line below" value={sub} onChange={setSub} /></div>
        <div className="grid gap-4 sm:grid-cols-3"><SelectField label="Paper" value={paper} onChange={(v) => lock(() => setPaper(v))} options={Object.keys(PAPER).map((v) => ({ value: v, label: v }))} /><SelectField label="Direction" value={turn} onChange={(v) => lock(() => setTurn(v))} options={[{ value: 'portrait', label: 'Portrait' }, { value: 'landscape', label: 'Landscape' }]} /><NumberField label="Line thickness" value={thick} onChange={setThick} min={0.3} max={4} step={0.1} unit="×" /></div>
        <div><p className="mb-2 text-sm font-semibold">Colours</p><div className="flex flex-wrap gap-2">{SCHEMES.map((c) => <button key={c.name} type="button" aria-pressed={colors.name === c.name} onClick={() => setColors(c)} className={`flex h-11 items-center gap-2.5 rounded-full border pl-2 pr-4 text-[13px] font-semibold ${colors.name === c.name ? 'border-coral bg-coral-soft' : 'border-slate-200 bg-white hover:bg-slate-100'}`}><i className="grid size-7 place-items-center rounded-full border border-slate-200" style={{ background: c.page }}><i className="size-2.5 rounded-full" style={{ background: c.road }} /></i>{c.name}</button>)}</div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{([['page', 'Page'], ['road', 'Roads'], ['water', 'Water'], ['green', 'Parks']] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2.5 text-[13px] text-slate-600"><input type="color" value={colors[k]} onChange={(e) => setColors({ ...colors, name: 'My colours', [k]: e.target.value })} className="h-9 w-11 cursor-pointer rounded-lg border border-slate-200 bg-white p-1" />{l}</label>)}</div></div>
        <div className="flex items-center justify-between gap-4 text-sm font-semibold">Small streets too<Toggle checked={streets} onChange={(v) => lock(() => setStreets(v))} label="Small streets too" /></div>
        {area.shape && <div className="flex items-center justify-between gap-4 text-sm font-semibold">Cut to {area.name}<Toggle checked={cut} onChange={setCut} label="Cut to the boundary" /></div>}
        {tooBig && <p role="alert" className="text-[13px] text-bad">This area is too wide. Stay under {streets ? 25 : 60} km{streets ? ', or turn off small streets' : ''}.</p>}
        <Pill onClick={go} kind="accent" arrow disabled={!!busy || tooBig}>{busy ? 'Working' : 'Make the poster'}</Pill>
      </>}
      result={<>
        {got && <section className="rounded-[28px] border border-slate-200 bg-slate-100 p-5 sm:p-8"><canvas ref={cv} role="img" aria-label={`Poster of ${title}`} className="paper mx-auto max-h-[860px] max-w-full shadow-[0_18px_50px_-18px_rgba(15,15,17,.45)]" /><div className="no-print mt-7 flex flex-wrap justify-center gap-2"><Pill onClick={png}>Download PNG</Pill><Pill onClick={pdf} disabled={!!busy}>Download PDF</Pill><Pill kind="secondary" onClick={() => save(`${name}.svg`, svg(), 'image/svg+xml')}>Download SVG</Pill></div></section>}
        <div className="mt-5"><ResultCard title="Map poster" fileName="fpro-map-poster" error={err} empty={got ? null : busy ? 'Fetching the map.' : 'Pick an area and press Make the poster.'}
          inputs={[{ label: 'Centre', value: place }, { label: 'Paper', value: `${paper}, ${pw} × ${ph} mm` }, { label: 'Colours', value: colors.name }]}
          results={got ? [{ label: 'Print size', value: `${fmt(px[0], 0)} × ${fmt(px[1], 0)}`, unit: `pixels at ${dpi} dpi`, primary: true }, { label: 'Roads drawn', value: got.road.length, digits: 0 }, { label: 'Water shapes', value: got.water.length, digits: 0 }, { label: 'Parks and green areas', value: got.green.length, digits: 0 }] : []}
          method="Standard formula: Web Mercator projection" formula={['x = R × longitude, y = R × ln(tan(π/4 + latitude/2))', 'line width follows the road class']}
          sources={[dataSource('© OpenStreetMap contributors, ODbL'), formulaSource('The idea and the first five colour schemes come from Map Poster Creator by Vadim Apenko (MIT licence)')]}
          assumptions={['A poster is a picture, not a measured drawing. It has no scale bar on purpose.', 'Keep the small OpenStreetMap credit when you print or share it.', 'The SVG file opens in Illustrator, Inkscape and Figma, where every road stays editable.']} /></div>
      </>} />
  );
}
