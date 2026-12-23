// How a layer of shapes looks on the map: colours, classes, labels, 3D and time. No screen code.
import type maplibregl from 'maplibre-gl';
import type { Feature, LngLat } from '../calc/geo';
import { breaks, centre } from '../calc/gisOps';
import { natural } from '../calc/gisStats';
import { RAMP } from './lists';

export type How = 'equal' | 'quantile' | 'natural' | 'kinds';
export interface Look { color: string; by?: string; how?: How; /** Line width in pixels. */ width?: number; /** Strength, 10 to 100. */ clear?: number; label?: string; /** Field that lifts areas into 3D, and metres for one unit of it. */ tall?: string; times?: number; /** Field with a year or date, and what is on now. */ when?: string; now?: string; upTo?: boolean }
export const HOW: { value: How; label: string }[] = [{ value: 'equal', label: 'Equal steps' }, { value: 'quantile', label: 'Equal counts' }, { value: 'natural', label: 'Natural breaks' }, { value: 'kinds', label: 'One colour for each value' }];
export const KINDS = ['#2f6fde', '#f25c54', '#1a7842', '#d08700', '#8a5cd1', '#0f8b8d', '#b8322c', '#7a9a01', '#c2478f', '#5b4636', '#3fa7d6'], REST = '#9aa0a6';
const empty = (v: unknown) => v === undefined || v === '';
export const isNumber = (feats: Feature[], k: string) => feats.some((f) => !empty(f.props[k])) && feats.every((f) => empty(f.props[k]) || Number.isFinite(Number(f.props[k])));
export interface Key { color: string; text: string }
/** Colour of every class or value, with the text for the legend. */
export function classes(feats: Feature[], l: Look): { paint: unknown; key: Key[] } {
  if (!l.by) return { paint: l.color, key: [] }; const none = ['any', ['!', ['has', l.by]], ['==', ['get', l.by], '']];
  if (l.how === 'kinds' || !isNumber(feats, l.by)) { const n = new Map<string, number>(); for (const f of feats) if (!empty(f.props[l.by])) { const k = String(f.props[l.by]); n.set(k, (n.get(k) ?? 0) + 1); } const all = [...n].sort((a, b) => b[1] - a[1]), top = all.slice(0, KINDS.length).map((x) => x[0]).sort((x, y) => (isNumber(feats, l.by!) ? Number(x) - Number(y) : 0)); if (!top.length) return { paint: REST, key: [] }; return { paint: ['match', ['to-string', ['get', l.by]], ...top.flatMap((k, i) => [k, KINDS[i]]), REST], key: [...top.map((text, i) => ({ text, color: KINDS[i] })), ...(all.length > top.length ? [{ text: `${all.length - top.length} more`, color: REST }] : [])] }; }
  const cut = breaks(feats.map((f) => (empty(f.props[l.by!]) ? NaN : Number(f.props[l.by!]))), 5, l.how as 'equal' ?? 'equal', natural); if (cut.length < 2) return { paint: l.color, key: [] };
  return { paint: ['case', none, '#c4c7cc', ['step', ['to-number', ['get', l.by], 0], RAMP[0], ...cut.slice(0, -1).flatMap((c, i) => [c + Math.abs(c) * 1e-12, RAMP[i + 1]])]], key: cut.map((c, i) => ({ color: RAMP[i], text: `up to ${+c.toPrecision(6)}` })) };
}
/** Every value of the time field, in order. */
export function moments(feats: Feature[], field: string): string[] { const v = [...new Set(feats.flatMap((f) => (empty(f.props[field]) ? [] : [String(f.props[field])])))]; return v.every((x) => Number.isFinite(Number(x))) ? v.sort((a, b) => Number(a) - Number(b)) : v.sort((a, b) => { const x = Date.parse(a), y = Date.parse(b); return x === x && y === y ? x - y : a.localeCompare(b); }); }
export function inTime(feats: Feature[], l: Look): Set<string> | null { if (!l.when) return null; const all = moments(feats, l.when), k = Math.max(0, all.indexOf(l.now ?? all[0])); return new Set(l.upTo ? all.slice(0, k + 1) : [all[k]]); }
const metres = (v: unknown) => { const m = /^\s*(\d+(?:\.\d+)?)\s*(ft|feet|')?/.exec(String(v ?? '')); return m ? Number(m[1]) * (m[2] ? 0.3048 : 1) : 0; };

const PARTS = ['fill', 'tall', 'line', 'dot'] as const, seen = new WeakMap<maplibregl.Map, Map<string, { feats: Feature[]; extra: string }>>();
const at = (f: Feature): LngLat => (f.type === 'LineString' ? (f.coords as LngLat[])[f.coords.length >> 1] : centre(f));
/** A label as a small picture. This works offline, in Urdu too, and needs no font server. */
function word(text: string, dark: boolean): ImageData { const c = document.createElement('canvas'), k = c.getContext('2d')!, font = "600 24px 'Plus Jakarta Sans Variable', 'Noto Nastaliq Urdu', sans-serif", t = text.length > 40 ? `${text.slice(0, 39)}…` : text; k.font = font; const w = Math.ceil(k.measureText(t).width) + 12, h = 40; c.width = w; c.height = h; k.font = font; k.textBaseline = 'middle'; k.lineJoin = 'round'; k.lineWidth = 6; k.strokeStyle = dark ? 'rgba(15,15,17,.85)' : 'rgba(255,255,255,.92)'; k.fillStyle = dark ? '#fff' : '#0f0f11'; k.strokeText(t, 6, h / 2); k.fillText(t, 6, h / 2); return k.getImageData(0, 0, w, h); }

/** Brings the map in line with the list of layers. */
export function show(m: maplibregl.Map, layers: (Look & { id: string; feats: Feature[]; on: boolean })[], active: string, chosen: number | null, dark: boolean) {
  const memo = seen.get(m) ?? new Map<string, { feats: Feature[]; extra: string }>(); seen.set(m, memo); const src = (id: string) => m.getSource(id) as maplibregl.GeoJSONSource, none = { type: 'FeatureCollection' as const, features: [] };
  for (const id of [...memo.keys()]) if (!layers.some((l) => l.id === id)) { for (const p of [...PARTS.map((x) => `${id}-${x}`), `${id}-text`]) if (m.getLayer(p)) m.removeLayer(p); for (const s of [id, `t${id}`]) if (m.getSource(s)) m.removeSource(s); memo.delete(id); }
  for (const l of layers) {
    if (!m.getSource(l.id)) { m.addSource(l.id, { type: 'geojson', data: none }); m.addSource(`t${l.id}`, { type: 'geojson', data: none }); m.addLayer({ id: `${l.id}-fill`, type: 'fill', source: l.id }); m.addLayer({ id: `${l.id}-tall`, type: 'fill-extrusion', source: l.id }); m.addLayer({ id: `${l.id}-line`, type: 'line', source: l.id, layout: { 'line-join': 'round', 'line-cap': 'round' } }); m.addLayer({ id: `${l.id}-dot`, type: 'circle', source: l.id, paint: { 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.2 } }); m.addLayer({ id: `${l.id}-text`, type: 'symbol', source: `t${l.id}`, layout: { 'icon-image': ['get', 'pic'], 'icon-size': 0.5, 'icon-padding': 3, 'icon-offset': ['get', 'off'] as never } }); }
    const extra = [l.label, l.tall, l.times, dark].join('|'), old = memo.get(l.id);
    if (old?.feats !== l.feats || old.extra !== extra) {
      memo.set(l.id, { feats: l.feats, extra }); src(l.id).setData({ type: 'FeatureCollection', features: l.feats.map((f, i) => ({ type: 'Feature', id: i, properties: { ...f.props, ...(l.tall ? { _tall: metres(f.props[l.tall]) * (l.times ?? 1) } : {}) }, geometry: { type: f.type, coordinates: f.type === 'Point' ? f.coords[0] : f.type === 'Polygon' ? (f.coords as LngLat[][]).map((r) => [...r, r[0]]) : f.coords } as GeoJSON.Geometry })) });
      const pics = new Set<string>(); src(`t${l.id}`).setData(!l.label ? none : { type: 'FeatureCollection', features: l.feats.flatMap((f, i): GeoJSON.Feature[] => { const t = String((l.label === '\u0000name' ? f.name : f.props[l.label!]) ?? '').trim(); if (!t) return []; const pic = `w${dark ? 1 : 0}:${t}`; if (!pics.has(pic)) { if (pics.size >= 3000) return []; pics.add(pic); if (!m.hasImage(pic)) m.addImage(pic, word(t, dark)); } return [{ type: 'Feature', properties: { ...(l.when ? { [l.when]: f.props[l.when] } : {}), pic, off: f.type === 'Point' ? [0, -28] : [0, 0], n: i }, geometry: { type: 'Point', coordinates: at(f) } }]; }) });
    }
    const paint = classes(l.feats, l).paint as never, sel = (l.id === active && chosen !== null ? ['case', ['==', ['id'], chosen], 1, 0] : 0) as never, k = (l.clear ?? 100) / 100, t = inTime(l.feats, l), time = t ? ['in', ['to-string', ['get', l.when!]], ['literal', [...t]]] : null, only = (g: string[]) => ['all', ['in', ['geometry-type'], ['literal', g]], ...(time ? [time] : [])] as never, set = (p: string, n: string, v: unknown) => m.setPaintProperty(`${l.id}-${p}`, n, v as never);
    m.setFilter(`${l.id}-fill`, only(['Polygon'])); m.setFilter(`${l.id}-tall`, only(['Polygon'])); m.setFilter(`${l.id}-line`, only(['Polygon', 'LineString'])); m.setFilter(`${l.id}-dot`, only(['Point'])); m.setFilter(`${l.id}-text`, time as never);
    set('fill', 'fill-color', paint); set('fill', 'fill-opacity', (l.by ? 0.75 : 0.28) * k); set('line', 'line-color', l.by ? ['case', ['==', ['geometry-type'], 'Polygon'], '#5c5f66', paint] : l.color); set('line', 'line-width', ['+', l.width ?? 1.6, ['*', 3, sel]]); set('line', 'line-opacity', k); set('dot', 'circle-color', paint); set('dot', 'circle-radius', ['+', 4 + (l.width ?? 1.6) * 0.6, ['*', 5, sel]]); set('dot', 'circle-opacity', k); set('dot', 'circle-stroke-opacity', k);
    set('tall', 'fill-extrusion-color', paint); set('tall', 'fill-extrusion-height', ['coalesce', ['get', '_tall'], 0]); set('tall', 'fill-extrusion-opacity', 0.9 * k);
    for (const p of [...PARTS, 'text']) m.setLayoutProperty(`${l.id}-${p}`, 'visibility', l.on && (p !== 'tall' || l.tall) && (p !== 'text' || l.label) ? 'visible' : 'none');
  }
}
