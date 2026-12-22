import { useEffect, useRef, useState } from 'react';
import { MapPin, SquareDashedMousePointer, Upload, X } from 'lucide-react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { bbox, toGeoJSON, type Feature } from '../calc/geo';
import { boxKm, type Box } from '../lib/landData';
import { readGeoFile } from './FileDrop';
import { NumberField } from './InputField';
import { fmt } from '../lib/format';

export interface Area { box: Box; /** The boundary file, when one was opened. Results are cut to it. */ shape?: Feature[]; name?: string }
const CITIES: [string, number, number][] = [['Lahore', 74.34, 31.52], ['Karachi', 67.03, 24.88], ['Islamabad', 73.05, 33.7], ['Faisalabad', 73.09, 31.42], ['Multan', 71.47, 30.2], ['Peshawar', 71.55, 34.01], ['Quetta', 67.0, 30.19]];
const square = (lon: number, lat: number, km: number): Box => { const a = km / 222.64, o = a / Math.cos((lat * Math.PI) / 180); return [lon - o, lat - a, lon + o, lat + a]; };
export const START: Area = { box: square(74.25, 31.45, 8) };
const ring = (b: Box) => [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]];

/** A street map to choose an area on, by drawing, typing or opening a boundary, and to see the result over it. */
export function LandMap({ area, onArea, image, features, busy }: { area: Area; onArea: (a: Area) => void; image?: string | null; features?: Feature[]; busy?: string | null }) {
  const el = useRef<HTMLDivElement>(null), map = useRef<maplibregl.Map | null>(null), file = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false), [draw, setDraw] = useState(false), [show, setShow] = useState(true), [err, setErr] = useState(''), [off, setOff] = useState(false);
  const set = useRef(onArea); set.current = onArea;

  useEffect(() => {
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({ container: el.current!, attributionControl: { compact: false }, dragRotate: false, bounds: area.box, fitBoundsOptions: { padding: 40 },
        style: { version: 8, sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap contributors' } }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#e9ebee' } }, { id: 'osm', type: 'raster', source: 'osm' }] } });
    } catch { setErr('This browser could not start the map. You can still type the centre and size below.'); return; }
    map.current = m; m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right'); m.addControl(new maplibregl.ScaleControl({}), 'bottom-left');
    m.on('error', () => setOff(true));
    m.on('load', () => {
      const none = { type: 'FeatureCollection' as const, features: [] };
      m.addSource('data', { type: 'geojson', data: none }); m.addSource('area', { type: 'geojson', data: none });
      m.addLayer({ id: 'd-fill', type: 'fill', source: 'data', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#f25c54', 'fill-opacity': 0.25 } });
      m.addLayer({ id: 'd-line', type: 'line', source: 'data', paint: { 'line-color': '#de4840', 'line-width': 1.2 } });
      m.addLayer({ id: 'd-dot', type: 'circle', source: 'data', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-color': '#f25c54', 'circle-radius': 4, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } });
      m.addLayer({ id: 'a-line', type: 'line', source: 'area', paint: { 'line-color': '#0f0f11', 'line-width': 2.5, 'line-dasharray': [2, 1.5] } });
      setReady(true);
    });
    const r = new ResizeObserver(() => m.resize()); r.observe(el.current!);
    return () => { r.disconnect(); m.remove(); map.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const paintArea = (box: Box, shape?: Feature[]) => (map.current?.getSource('area') as maplibregl.GeoJSONSource | undefined)?.setData(shape ? JSON.parse(toGeoJSON(shape)) : { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: ring(box) } });
  useEffect(() => { if (ready) { paintArea(area.box, area.shape); map.current!.fitBounds(area.box, { padding: 40, duration: 400 }); } }, [area, ready]);
  useEffect(() => { if (ready) (map.current!.getSource('data') as maplibregl.GeoJSONSource).setData(JSON.parse(toGeoJSON(features ?? []))); }, [features, ready]);
  useEffect(() => {
    const m = map.current; if (!ready || !m || !image) return;
    const [w, s, e, n] = area.box; m.addSource('result', { type: 'image', url: image, coordinates: [[w, n], [e, n], [e, s], [w, s]] }); m.addLayer({ id: 'result', type: 'raster', source: 'result', paint: { 'raster-resampling': 'nearest', 'raster-fade-duration': 0 } }, 'd-fill');
    return () => { if (map.current) { m.removeLayer('result'); m.removeSource('result'); } };
  }, [image, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready && map.current!.getLayer('result')) map.current!.setLayoutProperty('result', 'visibility', show ? 'visible' : 'none'); }, [show, image, ready]);

  useEffect(() => {
    const m = map.current; if (!ready || !m || !draw) return;
    m.dragPan.disable(); m.getCanvas().style.cursor = 'crosshair'; let a: maplibregl.LngLat | null = null, box: Box | null = null;
    const down = (e: maplibregl.MapMouseEvent | maplibregl.MapTouchEvent) => { e.preventDefault(); a = e.lngLat; };
    const move = (e: maplibregl.MapMouseEvent | maplibregl.MapTouchEvent) => { if (a) { box = [Math.min(a.lng, e.lngLat.lng), Math.min(a.lat, e.lngLat.lat), Math.max(a.lng, e.lngLat.lng), Math.max(a.lat, e.lngLat.lat)]; paintArea(box); } };
    const up = () => { a = null; if (box && boxKm(box)[0] > 0.1 && boxKm(box)[1] > 0.1) { set.current({ box }); setDraw(false); } };
    m.on('mousedown', down); m.on('mousemove', move); m.on('mouseup', up); m.on('touchstart', down); m.on('touchmove', move); m.on('touchend', up);
    return () => { m.off('mousedown', down); m.off('mousemove', move); m.off('mouseup', up); m.off('touchstart', down); m.off('touchmove', move); m.off('touchend', up); m.dragPan.enable(); m.getCanvas().style.cursor = ''; };
  }, [draw, ready]);

  const open = async (f: File) => {
    try {
      const b = new Uint8Array(await f.arrayBuffer()), shape = readGeoFile(f.name, new TextDecoder().decode(b), b).filter((x) => x.type === 'Polygon');
      if (!shape.length) throw new Error('This file has no closed boundary. Use a KML, KMZ or GeoJSON file with an area in it.');
      setErr(''); onArea({ box: bbox(shape), shape, name: f.name.replace(/\.[^.]+$/, '') });
    } catch (e) { setErr((e as Error).message); }
  };
  const [w, s, e, n] = area.box, [kx, ky] = boxKm(area.box), lat = (s + n) / 2, lon = (w + e) / 2, side = Math.sqrt(kx * ky);
  const move = (lo: number, la: number, km: number) => { if ([lo, la, km].every(Number.isFinite) && km > 0.1 && km <= 200 && Math.abs(la) < 80 && Math.abs(lo) <= 180) onArea({ box: square(lo, la, km) }); };
  const pill = 'inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-[13px] font-semibold hover:bg-slate-100';
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setDraw(!draw)} aria-pressed={draw} className={draw ? `${pill} !border-coral !bg-coral-soft` : pill}><SquareDashedMousePointer size={16} strokeWidth={1.75} /> {draw ? 'Drag a box on the map' : 'Draw an area'}</button>
        <button type="button" onClick={() => file.current?.click()} className={pill}><Upload size={16} strokeWidth={1.75} /> Open a boundary</button>
        <input ref={file} type="file" accept=".kml,.kmz,.geojson,.json" className="hidden" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) open(f); ev.target.value = ''; }} />
        <label className={`${pill} relative`}><MapPin size={16} strokeWidth={1.75} /> Go to a city<select aria-label="Go to a city" value="" onChange={(ev) => { const c = CITIES.find((x) => x[0] === ev.target.value); if (c) move(c[1], c[2], Math.min(side, 15)); }} className="absolute inset-0 cursor-pointer opacity-0"><option value="" disabled>City</option>{CITIES.map((c) => <option key={c[0]}>{c[0]}</option>)}</select></label>
        {area.shape && <button type="button" onClick={() => onArea({ box: area.box })} className={pill}><X size={16} strokeWidth={1.75} /> Remove {area.name}</button>}
      </div>
      <div className="relative overflow-hidden rounded-[20px] border border-slate-200">
        <div ref={el} className="paper h-[460px] w-full" />
        {image && <label className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-navy-950 px-4 py-2 text-[13px] font-semibold text-white"><input type="checkbox" checked={show} onChange={(ev) => setShow(ev.target.checked)} /> Show the result</label>}
        {busy && <div role="status" className="absolute inset-x-0 bottom-0 bg-panel px-5 py-3 text-[13px] font-medium text-white">{busy}…</div>}
      </div>
      {(err || off) && <p role="alert" className="mt-2 text-[13px] text-slate-600">{err || 'Some street map images did not load. The map background needs the internet.'}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <NumberField label="Centre latitude" value={String(+lat.toFixed(5))} onChange={(v) => move(lon, +v, side)} min={-80} max={80} unit="°" />
        <NumberField label="Centre longitude" value={String(+lon.toFixed(5))} onChange={(v) => move(+v, lat, side)} min={-180} max={180} unit="°" />
        <NumberField label="Side of the square" value={String(+side.toFixed(2))} onChange={(v) => move(lon, lat, +v)} min={0.2} max={200} unit="km" />
      </div>
      <p className="mt-2 text-[13px] text-slate-600">{fmt(kx, 1)} × {fmt(ky, 1)} km, {fmt(kx * ky, 1)} sq km{area.shape ? `. Results are cut to ${area.name}.` : ''}</p>
    </div>
  );
}
