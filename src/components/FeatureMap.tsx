// Static map of features (no tiles, no internet): local projection, north up, scale bar.
import type { Feature, LngLat } from '../calc/geo';
import { project } from '../calc/geo';
import { Figure, North, ScaleBar, INK, MUSTARD, BAD, lbl } from './Drawing';

export function FeatureMap({ features, title, note, highlight, labels = true }: { features: Feature[]; title: string; note?: string; highlight?: (f: Feature, i: number) => 'bad' | 'mark' | undefined; labels?: boolean }) {
  const pts = features.flatMap((f) => (f.type === 'Polygon' ? (f.coords as LngLat[][]).flat() : (f.coords as LngLat[])));
  if (!pts.length) return null;
  const lat0 = pts.reduce((s, p) => s + p[1], 0) / pts.length, lon0 = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const xy = (p: LngLat) => project(p, lat0, lon0);
  const all = pts.map(xy);
  const W = 760, H = 460, pad = 30;
  const minX = Math.min(...all.map((p) => p[0])), maxX = Math.max(...all.map((p) => p[0])), minY = Math.min(...all.map((p) => p[1])), maxY = Math.max(...all.map((p) => p[1]));
  const k = Math.min((W - 2 * pad) / Math.max(maxX - minX, 1e-6), (H - 2 * pad - 30) / Math.max(maxY - minY, 1e-6));
  const ox = pad + (W - 2 * pad - (maxX - minX) * k) / 2, oy = pad;
  const S = (p: LngLat) => { const q = xy(p); return [ox + (q[0] - minX) * k, oy + (maxY - q[1]) * k] as [number, number]; };
  // scale bar: round length near 1/5 of width
  const target = (W / 5) / k; const mag = 10 ** Math.floor(Math.log10(target)); const len = [1, 2, 5, 10].map((m) => m * mag).reverse().find((m) => m <= target) ?? mag;
  const many = features.length > 60;
  return (
    <Figure title={title} note={note} w={W} h={H} label={`Map of ${features.length} features`}>
      {features.map((f, i) => {
        const hl = highlight?.(f, i);
        const stroke = hl === 'bad' ? BAD : INK;
        const fill = hl === 'bad' ? 'rgba(165,14,39,0.14)' : hl === 'mark' ? 'rgba(110,110,118,0.30)' : 'rgba(110,110,118,0.10)';
        if (f.type === 'Polygon') {
          const d = (f.coords as LngLat[][]).map((r) => 'M' + r.map((p) => S(p).join(',')).join('L') + 'Z').join(' ');
          const c = S((f.coords as LngLat[][])[0].reduce((a, p) => [a[0] + p[0] / (f.coords as LngLat[][])[0].length, a[1] + p[1] / (f.coords as LngLat[][])[0].length], [0, 0]) as LngLat);
          return <g key={i}><path d={d} fill={fill} stroke={stroke} strokeWidth={hl ? 1.25 : 0.75} fillRule="evenodd" />{labels && !many && <text x={c[0]} y={c[1]} textAnchor="middle" style={lbl}>{f.name.slice(0, 18)}</text>}</g>;
        }
        if (f.type === 'LineString') return <polyline key={i} points={(f.coords as LngLat[]).map((p) => S(p).join(',')).join(' ')} fill="none" stroke={hl === 'bad' ? BAD : INK} strokeWidth={1.25} />;
        const p = S((f.coords as LngLat[])[0]);
        return <g key={i}><circle cx={p[0]} cy={p[1]} r={4} fill={hl === 'bad' ? BAD : MUSTARD} stroke={INK} strokeWidth={0.75} />{labels && !many && <text x={p[0] + 6} y={p[1] - 6} style={lbl}>{f.name.slice(0, 18)}</text>}</g>;
      })}
      <North x={W - 26} y={36} />
      <ScaleBar x={pad} y={H - 26} px={len * k} text={len >= 1000 ? `${len / 1000} km` : `${len} m`} />
    </Figure>
  );
}
