// The map view: draw a boundary, place a drawing, or see the plan on a satellite picture. Only the background pictures come from the internet.
import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { bbox, toGeoJSON, type Feature, type LngLat } from '../calc/geo';
import { setBase } from '../gis/lists';

export interface Shown { feats: Feature[]; color: string }
const all = { type: 'FeatureCollection' as const, features: [] };
export function SiteMap({ layers, sketch, base, cross, go, onPoint }: { layers: Shown[]; sketch: LngLat[]; base: string; cross: boolean; /** Moves the map when it changes. */ go: [number, number, number, number] | null; onPoint: (p: LngLat) => void }) {
  const el = useRef<HTMLDivElement>(null), map = useRef<maplibregl.Map | null>(null), [ready, setReady] = useState(false), [bad, setBad] = useState(''), click = useRef(onPoint); click.current = onPoint;
  useEffect(() => {
    let m: maplibregl.Map; const b = layers.length ? bbox(layers.flatMap((l) => l.feats)) : null; try { m = new maplibregl.Map({ container: el.current!, bounds: b ?? go ?? [74.1, 31.3, 74.5, 31.65], fitBoundsOptions: { padding: 50 }, dragRotate: false, attributionControl: { compact: true }, style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eceef0' } }] } }); } catch { setBad('This browser cannot show the map. Open a boundary file instead.'); return; }
    map.current = m; m.getCanvas().classList.add('paper'); m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right'); m.addControl(new maplibregl.ScaleControl({}), 'bottom-left'); m.doubleClickZoom.disable();
    m.on('load', () => { m.addSource('plan', { type: 'geojson', data: all }); m.addSource('sketch', { type: 'geojson', data: all }); const poly: maplibregl.FilterSpecification = ['==', ['geometry-type'], 'Polygon']; m.addLayer({ id: 'plan-fill', type: 'fill', source: 'plan', filter: poly, paint: { 'fill-color': ['get', '_c'], 'fill-opacity': 0.75 } }); m.addLayer({ id: 'plan-line', type: 'line', source: 'plan', paint: { 'line-color': '#0f0f11', 'line-width': 0.6 } }); m.addLayer({ id: 'sketch-fill', type: 'fill', source: 'sketch', filter: poly, paint: { 'fill-color': '#f25c54', 'fill-opacity': 0.2 } }); m.addLayer({ id: 'sketch-line', type: 'line', source: 'sketch', paint: { 'line-color': '#f25c54', 'line-width': 3 } }); m.addLayer({ id: 'sketch-dot', type: 'circle', source: 'sketch', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#fff', 'circle-stroke-color': '#c93b33', 'circle-stroke-width': 2 } }); setReady(true); });
    m.on('click', (e) => click.current([e.lngLat.lng, e.lngLat.lat])); const r = new ResizeObserver(() => m.resize()); r.observe(el.current!); return () => { r.disconnect(); m.remove(); map.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) setBase(map.current!, base); }, [ready, base]);
  useEffect(() => { if (ready) (map.current!.getSource('plan') as maplibregl.GeoJSONSource).setData(JSON.parse(toGeoJSON(layers.flatMap((l) => l.feats.map((f) => ({ ...f, props: { _c: l.color } })))))); }, [ready, layers]);
  useEffect(() => { if (!ready) return; const f: Feature[] = sketch.map((p) => ({ name: '', type: 'Point', coords: [p], props: {} })); if (sketch.length === 2) f.push({ name: '', type: 'LineString', coords: sketch, props: {} }); if (sketch.length > 2) f.push({ name: '', type: 'Polygon', coords: [[...sketch, sketch[0]]], props: {} }); (map.current!.getSource('sketch') as maplibregl.GeoJSONSource).setData(JSON.parse(toGeoJSON(f))); }, [ready, sketch]);
  useEffect(() => { if (ready && go) map.current!.fitBounds(go, { padding: 40, maxZoom: 17, duration: 500 }); }, [ready, go]);
  useEffect(() => { if (ready) map.current!.getCanvas().style.cursor = cross ? 'crosshair' : ''; }, [ready, cross]);
  return <div className="relative h-full w-full"><div ref={el} className="h-full w-full" aria-label="Map" />{bad && <p role="alert" className="absolute inset-0 grid place-items-center bg-white p-6 text-sm">{bad}</p>}</div>;
}
