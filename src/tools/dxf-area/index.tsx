import { useMemo, useState } from 'react';
import { ToolPage } from '../../components/ToolPage';
import { SelectField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { FileDrop } from '../../components/FileDrop';
import { Figure, North, lbl, INK } from '../../components/Drawing';
import { parseDXF, planarArea, type DxfShape } from '../../calc/geo';
import { useSettings } from '../../store/settings';
import { usePersisted } from '../../lib/storage';
import { fmt } from '../../lib/format';

const PAL = ['#f2b92b', '#3d5f91', '#2f7d4f', '#a50e27', '#6a675f', '#c38e10', '#85827a', '#3d3c38'];

export default function DxfArea() {
  const marla = useSettings((s) => s.marlaSqft);
  const [shapes, setShapes] = useState<DxfShape[]>([]);
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [s, set] = usePersisted('dxf-area', { units: 'ft', boundary: '' });
  const load = (text: string, n: string) => {
    try { const sh = parseDXF(text); if (!sh.length) throw new Error('No entities found. Save the drawing as ASCII DXF (not binary) and try again.'); setShapes(sh); setName(n); setErr(null); }
    catch (e) { setErr((e as Error).message); setShapes([]); }
  };
  const toSqft = s.units === 'ft' ? 1 : s.units === 'm' ? 10.7639104 : 1 / 144;
  const closed = shapes.filter((x) => (x.type === 'polyline' && (x.closed || (x.pts.length > 2 && x.pts[0][0] === x.pts[x.pts.length - 1][0] && x.pts[0][1] === x.pts[x.pts.length - 1][1]))) || x.type === 'circle');
  const areaOf = (x: DxfShape) => (x.type === 'circle' ? Math.PI * (x.radius ?? 0) ** 2 : planarArea(x.pts)) * toSqft;
  const layers = useMemo(() => {
    const m = new Map<string, { n: number; sqft: number }>();
    closed.forEach((x) => { const e = m.get(x.layer) ?? { n: 0, sqft: 0 }; e.n++; e.sqft += areaOf(x); m.set(x.layer, e); });
    return [...m.entries()].sort((a, b) => b[1].sqft - a[1].sqft);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shapes, s.units]);
  const boundaryLayer = layers.some(([l]) => l === s.boundary) ? s.boundary : '';
  const boundarySqft = boundaryLayer ? Math.max(...closed.filter((x) => x.layer === boundaryLayer).map(areaOf)) : 0;
  const statement = layers.filter(([l]) => l !== boundaryLayer);
  const sumSqft = statement.reduce((a, [, v]) => a + v.sqft, 0);
  const base = boundarySqft || sumSqft;

  const pts = shapes.flatMap((x) => x.pts);
  const W = 760, H = 460, pad = 24;
  let draw = null;
  if (pts.length) {
    const minX = Math.min(...pts.map((p) => p[0])), maxX = Math.max(...pts.map((p) => p[0])), minY = Math.min(...pts.map((p) => p[1])), maxY = Math.max(...pts.map((p) => p[1]));
    const k = Math.min((W - 2 * pad) / Math.max(maxX - minX, 1e-6), (H - 2 * pad) / Math.max(maxY - minY, 1e-6));
    const P = (p: [number, number]) => `${pad + (p[0] - minX) * k},${H - pad - (p[1] - minY) * k}`;
    const col = (l: string) => PAL[Math.max(0, layers.findIndex(([x]) => x === l)) % PAL.length];
    draw = (
      <Figure title={name} note={`${closed.length} closed shapes on ${layers.length} layers`} w={W} h={H} label="Drawing of the DXF layers">
        {shapes.slice(0, 4000).map((x, i) => x.type === 'circle'
          ? null
          : x.type === 'text' || x.type === 'point' ? null
          : <polyline key={i} points={x.pts.map(P).join(' ') + (x.closed ? ' ' + P(x.pts[0]) : '')} fill={closed.includes(x) && x.layer !== boundaryLayer ? `${col(x.layer)}33` : 'none'} stroke={x.layer === boundaryLayer ? INK : col(x.layer)} strokeWidth={x.layer === boundaryLayer ? 1.5 : 0.6} />)}
        <North x={W - 26} y={36} />
        <text x={pad} y={H - 6} style={lbl}>colours follow the layers in the area statement</text>
      </Figure>
    );
  }

  return (
    <ToolPage id="dxf-area" wide
      intro="Open a housing scheme layout saved as DXF from AutoCAD. FPro sums the closed polylines on each layer and builds an area statement (land use, area, share of the site). Draw each land use on its own layer with closed polylines, as is normal for LDA and LG submissions."
      inputs={null}
      result={<div className="space-y-6">
        <FileDrop accept=".dxf" onText={(t, n) => load(t, n)} hint="ASCII DXF (AutoCAD: Save As > DXF). Closed LWPOLYLINE, POLYLINE and CIRCLE are measured." />
        {shapes.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Drawing units" value={s.units} onChange={(v) => set({ ...s, units: v })} options={[{ value: 'ft', label: 'Feet' }, { value: 'm', label: 'Metres' }, { value: 'in', label: 'Inches' }]} />
            <SelectField label="Site boundary layer" value={boundaryLayer} onChange={(v) => set({ ...s, boundary: v })} options={[{ value: '', label: 'None (use sum of layers)' }, ...layers.map(([l]) => ({ value: l, label: l }))]} />
          </div>
        )}
        {draw}
        <ResultCard title="Area statement" fileName="fpro-area-statement" error={err} empty={shapes.length ? null : 'Open a DXF file.'}
          inputs={[{ label: 'File', value: name || '-' }, { label: 'Units', value: s.units }, { label: 'Boundary layer', value: boundaryLayer || '(none)' }]}
          results={shapes.length ? [
            { label: boundaryLayer ? 'Site area (boundary)' : 'Total of layers', value: base / (marla * 20), unit: `kanal · ${fmt(base / 43560, 2)} acres`, digits: 2, primary: true },
            ...(boundaryLayer ? [{ label: 'Unaccounted (boundary minus layers)', value: (boundarySqft - sumSqft) / (marla * 20), unit: 'kanal', digits: 2, tone: Math.abs(boundarySqft - sumSqft) / Math.max(boundarySqft, 1) > 0.01 ? 'bad' as const : 'good' as const }] : []),
            ...statement.map(([l, v]) => ({ label: `${l} (${v.n})`, value: v.sqft / (marla * 20), unit: `kanal · ${fmt((v.sqft / Math.max(base, 1)) * 100, 2)}%`, digits: 2 })),
          ] : []}
          extraSheets={shapes.length ? [{ name: 'Area statement', rows: [['Layer', 'Shapes', 'Area (sq ft)', 'Area (kanal)', 'Area (acres)', 'Share %'], ...statement.map(([l, v]) => [l, v.n, v.sqft, v.sqft / (marla * 20), v.sqft / 43560, (v.sqft / Math.max(base, 1)) * 100])] }] : undefined}
          method="Shoelace area of each closed polyline, summed by layer"
          formula={['area = |sum (x_i y_i+1 - x_i+1 y_i)| / 2', 'share = layer area / site area']}
          sources={[formulaSource('Shoelace (Gauss) area formula')]}
          assumptions={['Overlapping shapes on the same layer are counted twice; keep land uses as non-overlapping closed polylines.', 'Arcs (bulges) in polylines are measured as straight segments.', 'Compare the shares with Housing Scheme Land Use for the rule checks.']}
        />
      </div>}
    />
  );
}
