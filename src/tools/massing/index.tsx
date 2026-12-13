import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, missingSource, typicalSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, MUTED, MUSTARD } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { buildingEnvelope } from '../../calc/rules';
import { sqftToLdaMarla } from '../../calc/units';
import { RULES } from '../../data/library';
import { citeRule } from '../../data/types';
import { fmt, num } from '../../lib/format';

const C30 = Math.cos(Math.PI / 6), S30 = 0.5;

export default function Massing() {
  const marla = useSettings((s) => s.marlaSqft);
  const [s, set, reset] = usePersisted('massing', { size: '10', frontage: '35', road: '40', areaType: 'approved_scheme', floorH: '11' });
  const err = validateNumber(s.size, { min: 1 }) || validateNumber(s.frontage, { min: 5 }) || validateNumber(s.road, { min: 0 }) || validateNumber(s.floorH, { min: 7 });
  const sqft = num(s.size) * marla;
  const width = num(s.frontage), depth = sqft / Math.max(width, 1);
  const env = err ? null : buildingEnvelope(RULES, sqft, sqftToLdaMarla(sqft), num(s.road), 'residential', s.areaType);
  const v = env?.values;
  const f = v?.building_line_ft ?? 0, r = v?.rear_ft ?? 0, sd = v?.side_ft ?? 0;
  const sides = v?.side_note && /both/i.test(v.side_note) ? 2 : sd ? 1 : 0;
  const bw = Math.max(0, width - sides * sd), bd = Math.max(0, depth - f - r);
  const cov = v?.max_coverage_pct ?? null;
  const fpMax = cov !== null ? Math.min(bw * bd, (sqft * cov) / 100) : bw * bd;
  const far = typeof v?.max_far === 'number' ? v.max_far : null;
  const hMax = v?.max_height_ft ?? null;
  const storeys = typeof v?.max_storeys === 'number' ? v.max_storeys : null;
  const floorH = num(s.floorH);
  const byH = hMax ? Math.floor(hMax / floorH) : Infinity;
  const byFar = far && fpMax ? Math.floor((far * sqft) / fpMax + 1e-9) : Infinity;
  const floors = Math.max(0, Math.min(storeys ?? Infinity, byH, byFar));
  const floorsShown = Number.isFinite(floors) ? floors : 3;
  const totalFloor = fpMax * floorsShown;
  const limiting = !Number.isFinite(floors) ? 'Not in library' : floors === storeys ? 'storey limit' : floors === byH ? 'height limit' : 'FAR';

  // axonometric
  const VW = 760, VH = 480;
  // fit the whole scene (plot, road strip and the tallest of height cap / building) into the drawing
  const topZ = Math.max(hMax ?? 0, floorsShown * floorH, 1);
  const roadD = Math.min(num(s.road), 40);
  const raw = (x: number, y: number, z: number) => [(x - y) * C30, (x + y) * S30 - z] as const;
  const corners = [[-10, 0], [width + 10, 0], [width + 10, depth + roadD], [-10, depth + roadD]].flatMap(([x, y]) => [raw(x, y, 0), raw(x, y, topZ)]);
  const bx0 = Math.min(...corners.map((p) => p[0])), bx1 = Math.max(...corners.map((p) => p[0])), by0 = Math.min(...corners.map((p) => p[1])), by1 = Math.max(...corners.map((p) => p[1]));
  const sc = Math.min((VW - 80) / (bx1 - bx0), (VH - 80) / (by1 - by0));
  const ox = 40 + ((VW - 80) - (bx1 - bx0) * sc) / 2 - bx0 * sc, oy = 30 + ((VH - 80) - (by1 - by0) * sc) / 2 - by0 * sc;
  const P = (x: number, y: number, z: number) => { const r = raw(x, y, z); return [ox + r[0] * sc, oy + r[1] * sc] as const; };
  const poly = (pts: (readonly [number, number])[]) => pts.map((p) => p.join(',')).join(' ');
  // building footprint origin (left side yard, rear at y=0 is back; front y=depth)
  const fx0 = sides === 2 ? sd : 0, fy0 = r;
  const fpScale = bw * bd > 0 ? Math.sqrt(fpMax / (bw * bd)) : 0; // shrink evenly to meet coverage
  const fw = bw * fpScale, fd = bd * fpScale;

  return (
    <ToolPage id="massing" onReset={reset}
      intro="See the largest building a residential plot allows, in three dimensions. Setbacks, coverage, height, storeys and FAR come from the LDA Building and Zoning Regulations; the model stacks the permitted floors on the buildable footprint so you can see which limit controls."
      inputs={<>
        <FieldGroup title="Plot">
          <NumberField label="Plot size" unit="marla" value={s.size} onChange={(v) => set({ ...s, size: v })} />
          <NumberField label="Frontage" unit="ft" value={s.frontage} onChange={(v) => set({ ...s, frontage: v })} help={`Depth ${fmt(depth, 1)} ft`} />
          <NumberField label="Road ROW" unit="ft" value={s.road} onChange={(v) => set({ ...s, road: v })} />
        </FieldGroup>
        <SelectField label="Area type" value={s.areaType} onChange={(v) => set({ ...s, areaType: v })} options={[{ value: 'approved_scheme', label: 'Approved scheme' }, { value: 'established_built_up', label: 'Established built-up area' }, { value: 'predominantly_open', label: 'Predominantly open area' }]} />
        <NumberField label="Floor-to-floor height" unit="ft" value={s.floorH} onChange={(v) => set({ ...s, floorH: v })} help="Typical value, verify for your design" />
      </>}
      result={<>
        {env && (
          <Figure title="Permitted massing" note={`${floorsShown} floors · ${limiting} controls`} w={VW} h={VH} label={`Axonometric massing: ${floorsShown} floors on a ${fmt(fpMax, 0)} sq ft footprint`}>
            {/* road */}
            <polygon points={poly([P(-10, depth, 0), P(width + 10, depth, 0), P(width + 10, depth + roadD, 0), P(-10, depth + roadD, 0)])} fill="rgba(28,28,30,0.06)" />
            {/* plot */}
            <polygon points={poly([P(0, 0, 0), P(width, 0, 0), P(width, depth, 0), P(0, depth, 0)])} fill="#fff" stroke={INK} strokeWidth={1.25} />
            {/* height cap */}
            {hMax && <polygon points={poly([P(fx0, fy0, hMax), P(fx0 + fw, fy0, hMax), P(fx0 + fw, fy0 + fd, hMax), P(fx0, fy0 + fd, hMax)])} fill="none" stroke={MUSTARD} strokeDasharray="5 4" />}
            {Array.from({ length: floorsShown }, (_, i) => {
              const z0 = i * floorH, z1 = (i + 1) * floorH;
              const top = i === floorsShown - 1;
              return (
                <g key={i}>
                  <polygon points={poly([P(fx0, fy0 + fd, z0), P(fx0 + fw, fy0 + fd, z0), P(fx0 + fw, fy0 + fd, z1), P(fx0, fy0 + fd, z1)])} fill={top ? 'rgba(110,110,118,0.30)' : 'rgba(110,110,118,0.18)'} stroke={INK} strokeWidth={0.75} />
                  <polygon points={poly([P(fx0 + fw, fy0, z0), P(fx0 + fw, fy0 + fd, z0), P(fx0 + fw, fy0 + fd, z1), P(fx0 + fw, fy0, z1)])} fill={top ? 'rgba(110,110,118,0.45)' : 'rgba(110,110,118,0.32)'} stroke={INK} strokeWidth={0.75} />
                  {top && <polygon points={poly([P(fx0, fy0, z1), P(fx0 + fw, fy0, z1), P(fx0 + fw, fy0 + fd, z1), P(fx0, fy0 + fd, z1)])} fill="url(#fp-hatch)" stroke={INK} strokeWidth={0.75} />}
                </g>
              );
            })}
            {(() => { const [x, y] = P(fx0 + fw, fy0 + fd, floorsShown * floorH); return <text x={x + 10} y={y} style={lblInk}>{fmt(floorsShown * floorH, 0)} ft</text>; })()}
            {hMax && (() => { const [x, y] = P(fx0, fy0, hMax); return <text x={x - 8} y={y - 6} textAnchor="end" style={lbl}>height cap {hMax} ft</text>; })()}
            {(() => { const [x, y] = P(width / 2, depth, 0); return <text x={x} y={y + 22} textAnchor="middle" style={lbl}>front · building line {f} ft</text>; })()}
            <text x={20} y={VH - 8} style={{ ...lbl, fill: MUTED }}>footprint {fmt(fpMax, 0)} sq ft · floor area {fmt(totalFloor, 0)} sq ft{far ? ` · FAR used ${fmt(totalFloor / sqft, 2)} of ${far}` : ''}</text>
          </Figure>
        )}
        <ResultCard title="Massing" fileName="fpro-massing" error={err}
          inputs={[{ label: 'Plot', value: `${s.size} marla, ${s.frontage} ft frontage` }, { label: 'Road ROW', value: `${s.road} ft` }, { label: 'Area type', value: s.areaType }, { label: 'Floor height', value: `${s.floorH} ft` }]}
          results={env ? [
            { label: 'Floors that fit', value: Number.isFinite(floors) ? floors : 'Not in library: enter value', digits: 0, primary: true, note: `Controlled by ${limiting}` },
            { label: 'Footprint (setbacks and coverage)', value: fpMax, dim: 'area', digits: 0, primary: true },
            { label: 'Total floor area', value: totalFloor, dim: 'area', digits: 0 },
            { label: 'Floors allowed by storey limit', value: storeys ?? 'Not in library' },
            { label: 'Floors allowed by height limit', value: Number.isFinite(byH) ? byH : 'Not in library', digits: 0 },
            { label: 'Floors allowed by FAR', value: Number.isFinite(byFar) ? byFar : 'Not in library', digits: 0 },
          ] : []}
          method="Footprint from setbacks capped by coverage; floors = min(storey limit, height / floor height, FAR x plot / footprint)"
          formula={['footprint = min((W - sides) x (D - front - rear), coverage % x plot)', 'floors = min(max storeys, floor(max height / floor height), floor(FAR x plot / footprint))']}
          sources={[...(env?.setbackRule ? [citeRule(env.setbackRule)] : [missingSource('Setbacks for this case')]), ...(env?.envelopeRule ? [citeRule(env.envelopeRule)] : [missingSource('Coverage / FAR / height for this case')]), typicalSource('Floor-to-floor height'), formulaSource('Envelope stacking')]}
          assumptions={['Residential houses only; use Building Envelope Checker for other land uses.', 'Basement, mumty and parapet are not drawn.', ...(env?.notes ?? [])]}
        />
      </>}
    />
  );
}
