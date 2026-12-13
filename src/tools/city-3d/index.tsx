import { useState } from 'react';
import { ToolPage } from '../../components/ToolPage';
import { NumberField, TextField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { FileDrop, readGeoFile } from '../../components/FileDrop';
import { Figure, lbl, INK } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { project, featureArea, type Feature, type LngLat } from '../../calc/geo';
import { fmt, num } from '../../lib/format';

// Demo block: a few buildings around a square, heights in metres.
const demo = (): Feature[] => {
  const o: LngLat = [74.3, 31.5], m = 1 / 111000;
  const b = (x: number, y: number, w: number, d: number, h: number, name: string): Feature => ({ name, type: 'Polygon', props: { height: h }, coords: [[[o[0] + x * m, o[1] + y * m], [o[0] + (x + w) * m, o[1] + y * m], [o[0] + (x + w) * m, o[1] + (y + d) * m], [o[0] + x * m, o[1] + (y + d) * m]]] });
  return [b(0, 0, 30, 20, 12, 'Shops'), b(40, 0, 25, 25, 36, 'Tower'), b(0, 35, 20, 30, 9, 'Houses'), b(25, 40, 15, 15, 6, 'Mosque'), b(50, 40, 30, 20, 18, 'Offices'), b(0, 75, 80, 12, 10, 'Row houses')];
};

export default function City3d() {
  const [feats, setFeats] = useState<Feature[]>(demo);
  const [err, setErr] = useState<string | null>(null);
  const [s, set] = usePersisted('city-3d', { field: 'height', floorH: '3.2', rot: '35', sun: '225' });
  const load = (t: string, n: string, b: Uint8Array) => { try { const f = readGeoFile(n, t, b).filter((x) => x.type === 'Polygon'); if (!f.length) throw new Error('No building polygons found.'); setFeats(f); setErr(null); } catch (e) { setErr((e as Error).message); } };
  const fh = num(s.floorH) || 3;
  const height = (f: Feature) => { const v = Number(f.props[s.field]); if (Number.isFinite(v) && v > 0) return /floor|storey|level/i.test(s.field) ? v * fh : v; return 6; };
  const pts = feats.flatMap((f) => (f.coords as LngLat[][])[0]);
  const lat0 = pts.reduce((a, p) => a + p[1], 0) / Math.max(pts.length, 1), lon0 = pts.reduce((a, p) => a + p[0], 0) / Math.max(pts.length, 1);
  const rot = (num(s.rot) * Math.PI) / 180, C30 = Math.cos(Math.PI / 6);
  const iso = (x: number, y: number, z: number) => { const xr = x * Math.cos(rot) - y * Math.sin(rot), yr = x * Math.sin(rot) + y * Math.cos(rot); return [(xr - yr) * C30, (xr + yr) * 0.5 - z] as [number, number]; };
  const blds = feats.map((f) => { const ring = (f.coords as LngLat[][])[0].map((p) => project(p, lat0, lon0)); const h = height(f); const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cy = ring.reduce((a, p) => a + p[1], 0) / ring.length; const xr = cx * Math.cos(rot) + cy * Math.sin(rot), yr = cx * Math.sin(rot) - cy * Math.cos(rot); return { f, ring, h, depth: xr + yr }; }).sort((a, b) => a.depth - b.depth);
  const all = blds.flatMap((b) => b.ring.flatMap((p) => [iso(p[0], -p[1], 0), iso(p[0], -p[1], b.h)]));
  const W = 760, H = 480, pad = 30;
  const minX = Math.min(...all.map((p) => p[0])), maxX = Math.max(...all.map((p) => p[0])), minY = Math.min(...all.map((p) => p[1])), maxY = Math.max(...all.map((p) => p[1]));
  const k = Math.min((W - 2 * pad) / Math.max(maxX - minX, 1), (H - 2 * pad) / Math.max(maxY - minY, 1));
  const P = (x: number, y: number, z: number) => { const [a, b] = iso(x, -y, z); return `${pad + (a - minX) * k},${pad + (b - minY) * k}`; };
  const sunA = (num(s.sun) * Math.PI) / 180;
  const shade = (a: [number, number], b: [number, number]) => { const nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; const d = (nx / l) * Math.sin(sunA) + (ny / l) * Math.cos(sunA); return 0.18 + 0.5 * Math.max(0, d); };
  const gfa = blds.reduce((a, b) => a + featureArea(b.f) * Math.max(1, Math.round(b.h / fh)), 0);
  return (
    <ToolPage id="city-3d" onReset={() => setFeats(demo())}
      intro="A quick 3D view of buildings from a GIS layer: open a GeoJSON or KML of building footprints with a height (or floors) attribute and see the block in three dimensions, rotate it and light it from any direction. A demo block is shown until you open a file."
      inputs={<>
        <FileDrop accept=".geojson,.json,.kml,.kmz" onText={load} hint="Building footprints with a height or floors field" />
        <TextField label="Height attribute" value={s.field} onChange={(v) => set({ ...s, field: v })} />
        <NumberField label="Storey height (if the field is floors)" unit="m" value={s.floorH} onChange={(v) => set({ ...s, floorH: v })} />
        <label className="block text-[13px] text-navy-900">View angle <input type="range" min={0} max={360} value={s.rot} onChange={(e) => set({ ...s, rot: e.target.value })} className="w-full accent-[#96969c]" aria-label="View angle" /></label>
        <label className="block text-[13px] text-navy-900">Light from (degrees from north) <input type="range" min={0} max={360} value={s.sun} onChange={(e) => set({ ...s, sun: e.target.value })} className="w-full accent-[#96969c]" aria-label="Light direction" /></label>
      </>}
      result={<>
        <Figure title="3D view" note={`${blds.length} buildings · tallest ${fmt(Math.max(...blds.map((b) => b.h)), 0)} m`} w={W} h={H} label="Axonometric 3D view of buildings">
          {blds.map((b, i) => {
            const r = b.ring, n = r.length;
            const walls = r.map((p, j) => { const q = r[(j + 1) % n]; return { d: `M${P(p[0], p[1], 0)} L${P(q[0], q[1], 0)} L${P(q[0], q[1], b.h)} L${P(p[0], p[1], b.h)} Z`, s: shade(p, q) }; });
            return (
              <g key={i}>
                {walls.map((w, j) => <path key={j} d={w.d} fill={`rgba(110,110,118,${w.s})`} stroke={INK} strokeWidth={0.5} />)}
                <path d={`M${r.map((p) => P(p[0], p[1], b.h)).join(' L')} Z`} fill="#f3f3f4" stroke={INK} strokeWidth={0.75} />
              </g>
            );
          })}
          <text x={W - 10} y={H - 8} textAnchor="end" style={lbl}>drag the sliders to rotate and relight</text>
        </Figure>
        <ResultCard title="Building stock" fileName="fpro-city-3d" error={err}
          inputs={[{ label: 'Buildings', value: blds.length }, { label: 'Height field', value: s.field }]}
          results={[
            { label: 'Footprint area', value: blds.reduce((a, b) => a + featureArea(b.f), 0), unit: 'sq m', digits: 0, primary: true },
            { label: 'Estimated floor area', value: gfa, unit: 'sq m', digits: 0, primary: true },
            { label: 'Average height', value: blds.reduce((a, b) => a + b.h, 0) / Math.max(blds.length, 1), unit: 'm', digits: 1 },
            { label: 'Tallest', value: Math.max(...blds.map((b) => b.h)), unit: 'm', digits: 1 },
          ]}
          method="Extruded footprints in an axonometric projection, painted back to front; floor area = footprint x storeys"
          formula={['storeys = height / storey height', 'floor area = sum(footprint x storeys)']}
          sources={[formulaSource('Axonometric projection; extrusion')]}
          assumptions={['Buildings without a height get 6 m.', 'Painter ordering can mis-draw interlocking buildings; it is a quick view, not a 3D model.']}
        />
      </>}
    />
  );
}
