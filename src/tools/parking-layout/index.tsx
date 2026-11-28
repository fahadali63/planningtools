import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, missingSource } from '../../components/SourceBadge';
import { Figure, Dim, lbl, lblInk, INK, MUSTARD, FAINT } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { ruleById } from '../../data/library';
import { citeRule, type Rule } from '../../data/types';
import { fmt, num } from '../../lib/format';

interface Geo { car: { stall_width_ft: number; stall_length_ft: number; aisle_one_way_90_ft: number; aisle_two_way_ft: number } }

/** 90-degree parking in double-loaded modules (stall + aisle + stall) across the lot depth. */
export function parkingLayout(W: number, D: number, sw: number, sl: number, aisle: number, edge: number) {
  const usableW = W - 2 * edge;
  const perRow = Math.max(0, Math.floor(usableW / sw));
  const module = 2 * sl + aisle;
  let modules = Math.max(0, Math.floor((D - 2 * edge) / module));
  let rest = D - 2 * edge - modules * module;
  const single = rest >= sl + aisle;
  if (single) rest -= sl + aisle;
  const rows = modules * 2 + (single ? 1 : 0);
  if (rows === 0) modules = 0;
  return { perRow, modules, single, rows, stalls: rows * perRow, module };
}

export default function ParkingLayout() {
  const geoRule = ruleById('lda-bzr-2019-park-002') as Rule;
  const accRule = ruleById('lda-bzr-2019-park-005') as Rule;
  const mcRule = ruleById('lda-bzr-2019-apt-011') as Rule;
  const g = (geoRule.value as Geo).car;
  const [s, set, reset] = usePersisted('parking-layout', { W: '200', D: '150', flow: 'two', edge: '0' });
  const err = validateNumber(s.W, { min: 10 }) || validateNumber(s.D, { min: 10 }) || validateNumber(s.edge, { min: 0 });
  const aisle = s.flow === 'two' ? g.aisle_two_way_ft : g.aisle_one_way_90_ft;
  const W = num(s.W), D = num(s.D), edge = num(s.edge);
  const r = err ? null : parkingLayout(W, D, g.stall_width_ft, g.stall_length_ft, aisle, edge);
  const stalls = r?.stalls ?? 0;
  const accessible = stalls >= 20 && stalls <= 50 ? 1 : null;
  const carArea = stalls * g.stall_width_ft * g.stall_length_ft;

  const VW = 760, VH = 480, pad = 50;
  const k = Math.min((VW - 2 * pad) / W, (VH - 2 * pad - 24) / D);
  const ox = (VW - W * k) / 2, oy = pad;
  const stallRects: { x: number; y: number; flip: boolean }[] = [];
  const aisles: number[] = [];
  if (r) {
    let y = edge;
    const rowsY: { y: number; flip: boolean }[] = [];
    for (let m = 0; m < r.modules; m++) { rowsY.push({ y, flip: false }); aisles.push(y + g.stall_length_ft); rowsY.push({ y: y + g.stall_length_ft + aisle, flip: true }); y += r.module; }
    if (r.single) { rowsY.push({ y, flip: false }); aisles.push(y + g.stall_length_ft); }
    rowsY.forEach((row) => { for (let i = 0; i < r.perRow; i++) stallRects.push({ x: edge + i * g.stall_width_ft, y: row.y, flip: row.flip }); });
  }
  const draw = stallRects.length <= 900;

  return (
    <ToolPage id="parking-layout" onReset={reset}
      intro="Lay out a surface or deck car park with 90-degree stalls. Stall and aisle sizes come from the LDA Building and Zoning Regulations; you get the number of stalls, the accessible space and the motorcycle area, with a scaled bay drawing."
      inputs={<>
        <FieldGroup title="Parking area">
          <NumberField label="Length along the aisles" unit="ft" value={s.W} onChange={(v) => set({ ...s, W: v })} />
          <NumberField label="Depth across the aisles" unit="ft" value={s.D} onChange={(v) => set({ ...s, D: v })} />
        </FieldGroup>
        <SelectField label="Traffic in aisles" value={s.flow} onChange={(v) => set({ ...s, flow: v })} options={[{ value: 'two', label: `Two-way (${g.aisle_two_way_ft} ft aisle)` }, { value: 'one', label: `One-way 90° (${g.aisle_one_way_90_ft} ft aisle)` }]} />
        <NumberField label="Edge strip (landscape, walkway)" unit="ft" value={s.edge} onChange={(v) => set({ ...s, edge: v })} />
      </>}
      result={<>
        {r && (
          <Figure title="Bay layout" note={`${stalls} stalls · ${g.stall_width_ft} x ${g.stall_length_ft} ft · aisle ${aisle} ft`} w={VW} h={VH} label={`Parking layout with ${stalls} stalls`}>
            <rect x={ox} y={oy} width={W * k} height={D * k} fill={FAINT} stroke={INK} strokeWidth={1.5} />
            {aisles.map((y, i) => (
              <g key={i}>
                <line x1={ox + edge * k + 8} y1={oy + (y + aisle / 2) * k} x2={ox + (W - edge) * k - 8} y2={oy + (y + aisle / 2) * k} stroke={MUSTARD} strokeDasharray="8 6" />
                <text x={ox + edge * k + 10} y={oy + (y + aisle / 2) * k - 4} style={lbl}>aisle {aisle} ft {s.flow === 'two' ? '⇄' : '→'}</text>
              </g>
            ))}
            {draw && stallRects.map((q, i) => (
              <rect key={i} x={ox + q.x * k} y={oy + q.y * k} width={g.stall_width_ft * k} height={g.stall_length_ft * k}
                fill={accessible && i === 0 ? 'url(#fp-hatch)' : '#fff'} stroke={INK} strokeWidth={0.6} />
            ))}
            {!draw && <text x={VW / 2} y={VH / 2} textAnchor="middle" style={lblInk}>{stalls} stalls</text>}
            {draw && stallRects[0] && <Dim x1={ox + stallRects[0].x * k} y1={oy + stallRects[0].y * k - 10} x2={ox + (stallRects[0].x + g.stall_width_ft) * k} y2={oy + stallRects[0].y * k - 10} text={`${g.stall_width_ft}`} offset={8} />}
            <Dim x1={ox} y1={oy + D * k + 16} x2={ox + W * k} y2={oy + D * k + 16} text={`${fmt(W, 0)} ft`} side={-1} offset={20} />
            <Dim x1={ox - 16} y1={oy} x2={ox - 16} y2={oy + D * k} text={`${fmt(D, 0)} ft`} />
          </Figure>
        )}
        <ResultCard title="Parking layout" fileName="fpro-parking-layout" error={err}
          inputs={[{ label: 'Area', value: `${s.W} x ${s.D} ft` }, { label: 'Aisle', value: `${aisle} ft (${s.flow === 'two' ? 'two-way' : 'one-way'})` }, { label: 'Edge strip', value: `${s.edge} ft` }]}
          results={r ? [
            { label: 'Car stalls (90°)', value: stalls, digits: 0, primary: true, note: `${r.perRow} per row x ${r.rows} rows` },
            { label: 'Area per stall (incl. aisles)', value: stalls ? (W * D) / stalls : null, dim: 'area', digits: 0 },
            { label: 'Accessible stalls (12 ft wide)', value: accessible ?? (stalls < 20 ? 'Not required below 20' : 'Not in library: enter value'), primary: true },
            { label: 'Motorcycle area (16% of car parking area)', value: carArea * 0.16, dim: 'area', digits: 0, note: 'Rule written for apartment buildings' },
            { label: 'Module depth (stall + aisle + stall)', value: r.module, dim: 'length' },
          ] : []}
          method="Double-loaded 90-degree parking modules using library stall and aisle sizes"
          formula={['stalls per row = floor((length - 2 x edge) / stall width)', 'module = 2 x stall length + aisle; modules = floor((depth - 2 x edge) / module)', 'motorcycle area = 0.16 x car parking area']}
          sources={[citeRule(geoRule), citeRule(accRule), citeRule(mcRule), ...(stalls > 50 ? [missingSource('Accessible spaces above 50 stalls')] : []), formulaSource('Module layout (geometry)')]}
          assumptions={['Ramps, entry/exit lanes, columns and turning space at row ends are not deducted; allow for them in the real layout.', 'The library gives the accessible-space rule only for 20 to 50 spaces.']}
        />
      </>}
    />
  );
}
