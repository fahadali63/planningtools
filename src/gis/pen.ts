// Drawing and moving shapes on the map. It keeps no layers itself: it asks for shapes and gives back changed ones.
import maplibregl from 'maplibre-gl';
import type { Feature, LngLat } from '../calc/geo';

export type PenKind = 'Point' | 'LineString' | 'Polygon';
const POINTS = 400, src = (m: maplibregl.Map) => m.getSource('pen') as maplibregl.GeoJSONSource | undefined;
export const penLayers = (m: maplibregl.Map) => { m.addSource('pen', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); m.addLayer({ id: 'pen-line', type: 'line', source: 'pen', paint: { 'line-color': '#f25c54', 'line-width': 2.5, 'line-dasharray': [2, 1.5] } }); m.addLayer({ id: 'pen-dot', type: 'circle', source: 'pen', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-color': '#fff', 'circle-stroke-color': '#f25c54', 'circle-stroke-width': 2, 'circle-radius': 4.5 } }); };
export function drawPen(m: maplibregl.Map, kind: PenKind | null, pts: LngLat[], tip?: LngLat) {
  const all = tip && pts.length ? [...pts, tip] : pts, line = kind === 'Polygon' && all.length > 2 ? [...all, all[0]] : all; for (const l of ['pen-line', 'pen-dot']) if (kind && m.getLayer(l)) m.moveLayer(l);
  src(m)?.setData({ type: 'FeatureCollection', features: !kind ? [] : [...(line.length > 1 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: line } }] : []), ...pts.map((p) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: p } }))] });
}
/** The closest corner of any shape within `px` pixels, or the place itself. */
export function snapTo(m: maplibregl.Map, at: maplibregl.LngLat, sets: Feature[][], own: LngLat[] = [], px = 10): LngLat {
  const o = m.project(at); let best: LngLat = [at.lng, at.lat], d = px, seen = 0; const deg = Math.abs(m.unproject([o.x + px, o.y]).lng - at.lng) * 1.5 + 1e-12, test = (p: LngLat) => { if (Math.abs(p[0] - at.lng) > deg || Math.abs(p[1] - at.lat) > deg) return; const q = m.project(p), k = Math.hypot(q.x - o.x, q.y - o.y); if (k < d) { d = k; best = p; } }; own.forEach(test);
  for (const feats of sets) for (const f of feats) { if (seen > 300000) return best; const c = f.type === 'Polygon' ? (f.coords as LngLat[][]).flat() : (f.coords as LngLat[]); seen += c.length; c.forEach(test); } return best;
}
/** Handles on every corner of one shape. Drag to move, click a small one to add a corner, right click to remove one. */
export function handles(m: maplibregl.Map, f: Feature, give: (f: Feature) => void, near: (p: maplibregl.LngLat) => LngLat): (() => void) | string {
  const rings = f.type === 'Polygon' ? (f.coords as LngLat[][]) : [f.coords as LngLat[]], n = rings.reduce((s, r) => s + r.length, 0); if (n > POINTS) return `This shape has ${n} corners. Simplify it first: handles work up to ${POINTS}.`; const marks: maplibregl.Marker[] = [], least = f.type === 'Polygon' ? 3 : f.type === 'LineString' ? 2 : 1, put = (r: LngLat[][]) => give({ ...f, coords: f.type === 'Polygon' ? r : r[0] });
  const dot = (small: boolean, label: string) => { const e = document.createElement('div'); e.setAttribute('aria-label', label); e.title = label; e.style.cssText = `width:${small ? 10 : 14}px;height:${small ? 10 : 14}px;border-radius:50%;border:2px solid #f25c54;background:${small ? '#f25c54' : '#fff'};opacity:${small ? 0.55 : 1};cursor:${small ? 'copy' : 'move'}`; return e; };
  rings.forEach((r, i) => r.forEach((p, j) => {
    const e = dot(false, 'Drag to move. Right click to remove'), k = new maplibregl.Marker({ element: e, draggable: true }).setLngLat(p).addTo(m); marks.push(k); k.on('dragend', () => { const q = near(k.getLngLat()); put(rings.map((x, a) => (a === i ? x.map((y, b) => (b === j ? q : y)) : x))); }); e.addEventListener('click', (x) => x.stopPropagation()); e.addEventListener('contextmenu', (x) => { x.preventDefault(); x.stopPropagation(); if (r.length > least) put(rings.map((y, a) => (a === i ? y.filter((_, b) => b !== j) : y))); });
    if (f.type === 'Point' || n > POINTS / 2 || (f.type === 'LineString' && j === r.length - 1)) return; const b = r[(j + 1) % r.length], c: LngLat = [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2], s = dot(true, 'Click to add a corner here'); marks.push(new maplibregl.Marker({ element: s }).setLngLat(c).addTo(m)); s.addEventListener('click', (x) => { x.stopPropagation(); put(rings.map((y, a) => (a === i ? [...y.slice(0, j + 1), c, ...y.slice(j + 1)] : y))); });
  })); return () => marks.forEach((k) => k.remove());
}
