import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, Dim, North, lbl, lblInk, INK, MUSTARD, FAINT } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { fmt, num } from '../../lib/format';

/** Lays plots back to back in rows along internal roads inside a rectangular block. */
export function subdivide(W: number, D: number, pw: number, pd: number, road: number, periph: number) {
  const usableW = W - 2 * periph;
  const perRow = Math.max(0, Math.floor(usableW / pw));
  // a "street block" = road + two rows of plots back to back
  const unit = road + 2 * pd;
  const innerD = D - 2 * periph;
  let blocks = Math.max(0, Math.floor((innerD + road) / unit));
  let leftover = innerD - (blocks * unit - road);
  let singleRow = false;
  if (leftover >= road + pd) { singleRow = true; leftover -= road + pd; }
  const rows = blocks * 2 + (singleRow ? 1 : 0);
  if (rows === 0) blocks = 0;
  const plots = rows * perRow;
  const roads = blocks > 0 ? blocks - 1 + (singleRow ? 1 : 0) : 0;
  return { perRow, rows, plots, roads, blocks, singleRow, plotArea: plots * pw * pd, roadArea: roads * road * W + 2 * periph * (W + D) - 4 * periph * periph, leftover };
}

export default function PlotSubdivision() {
  const marla = useSettings((s) => s.marlaSqft);
  const [s, set, reset] = usePersisted('plot-subdivision', { W: '600', D: '400', pw: '25', pd: '45', road: '30', periph: '40' });
  const err = (['W', 'D', 'pw', 'pd'] as const).map((k) => validateNumber(s[k], { min: 1 })).find(Boolean) || validateNumber(s.road, { min: 0 }) || validateNumber(s.periph, { min: 0 }) || null;
  const W = num(s.W), D = num(s.D), pw = num(s.pw), pd = num(s.pd), road = num(s.road), periph = num(s.periph);
  const r = err ? null : subdivide(W, D, pw, pd, road, periph);
  const total = W * D;
  const plotMarla = (pw * pd) / marla;

  const VW = 760, VH = 520, pad = 50;
  const k = Math.min((VW - 2 * pad) / W, (VH - 2 * pad - 20) / D);
  const ox = (VW - W * k) / 2, oy = pad;
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  const roadsY: number[] = [];
  if (r) {
    let y = periph;
    for (let b = 0; b < r.blocks; b++) {
      for (let row = 0; row < 2; row++) { for (let i = 0; i < r.perRow; i++) rects.push({ x: periph + i * pw, y: y + row * pd, w: pw, h: pd }); }
      y += 2 * pd;
      if (b < r.blocks - 1 || r.singleRow) { roadsY.push(y); y += road; }
    }
    if (r.singleRow) for (let i = 0; i < r.perRow; i++) rects.push({ x: periph + i * pw, y, w: pw, h: pd });
  }
  const tooMany = rects.length > 1500;

  return (
    <ToolPage id="plot-subdivision" onReset={reset}
      intro="Lay out a rectangular block into plots: rows of plots back to back along internal roads, with a peripheral road around the block. You get the plot count, the saleable share and a scaled drawing to test plot sizes before detailed layout."
      inputs={<>
        <FieldGroup title="Block">
          <NumberField label="Block width" unit="ft" value={s.W} onChange={(v) => set({ ...s, W: v })} />
          <NumberField label="Block depth" unit="ft" value={s.D} onChange={(v) => set({ ...s, D: v })} />
        </FieldGroup>
        <FieldGroup title="Plot">
          <NumberField label="Plot frontage" unit="ft" value={s.pw} onChange={(v) => set({ ...s, pw: v })} />
          <NumberField label="Plot depth" unit="ft" value={s.pd} onChange={(v) => set({ ...s, pd: v })} help={`${fmt(plotMarla, 2)} marla at ${marla} sq ft`} />
        </FieldGroup>
        <FieldGroup title="Roads">
          <NumberField label="Internal road ROW" unit="ft" value={s.road} onChange={(v) => set({ ...s, road: v })} />
          <NumberField label="Peripheral road ROW" unit="ft" value={s.periph} onChange={(v) => set({ ...s, periph: v })} />
        </FieldGroup>
      </>}
      result={<>
        {r && (
          <Figure title="Subdivision layout" note={`${r.plots} plots of ${fmt(pw, 0)} x ${fmt(pd, 0)} ft`} w={VW} h={VH} label={`Block ${W} by ${D} ft subdivided into ${r.plots} plots`}>
            <rect x={ox} y={oy} width={W * k} height={D * k} fill={FAINT} stroke={INK} strokeWidth={1.5} />
            <rect x={ox + periph * k} y={oy + periph * k} width={(W - 2 * periph) * k} height={(D - 2 * periph) * k} fill="#fff" />
            {roadsY.map((y, i) => <rect key={i} x={ox + periph * k} y={oy + y * k} width={(W - 2 * periph) * k} height={road * k} fill={FAINT} />)}
            {!tooMany && rects.map((q, i) => <rect key={i} x={ox + q.x * k} y={oy + q.y * k} width={q.w * k} height={q.h * k} fill="rgba(242,185,43,0.18)" stroke={INK} strokeWidth={0.5} />)}
            {tooMany && <text x={VW / 2} y={VH / 2} textAnchor="middle" style={lblInk}>{r.plots} plots (too many to draw individually)</text>}
            {rects[0] && <rect x={ox + rects[0].x * k} y={oy + rects[0].y * k} width={rects[0].w * k} height={rects[0].h * k} fill={`url(#fp-hatch)`} stroke={MUSTARD} strokeWidth={1.25} />}
            <Dim x1={ox} y1={oy - 18} x2={ox + W * k} y2={oy - 18} text={`${fmt(W, 0)} ft`} />
            <Dim x1={ox - 18} y1={oy} x2={ox - 18} y2={oy + D * k} text={`${fmt(D, 0)} ft`} />
            <North x={VW - 26} y={oy + 26} />
            <text x={ox} y={oy + D * k + 22} style={lbl}>grey = roads · mustard = plots · hatched = one plot of {fmt(plotMarla, 1)} marla</text>
          </Figure>
        )}
        <ResultCard title="Subdivision" fileName="fpro-plot-subdivision" error={err}
          inputs={[{ label: 'Block', value: `${s.W} x ${s.D} ft` }, { label: 'Plot', value: `${s.pw} x ${s.pd} ft` }, { label: 'Internal road', value: `${s.road} ft` }, { label: 'Peripheral road', value: `${s.periph} ft` }]}
          results={r ? [
            { label: 'Plots', value: r.plots, unit: `(${r.perRow} per row x ${r.rows} rows)`, digits: 0, primary: true },
            { label: 'Saleable plot area', value: r.plotArea, dim: 'area', primary: true, note: `${fmt((r.plotArea / total) * 100, 1)}% of the block` },
            { label: 'Road area (internal + peripheral)', value: Math.min(total, r.roadArea), dim: 'area', note: `${fmt((Math.min(total, r.roadArea) / total) * 100, 1)}%` },
            { label: 'Left over (not plotted)', value: Math.max(0, total - r.plotArea - Math.min(total, r.roadArea)), dim: 'area' },
            { label: 'Plot size', value: plotMarla, unit: 'marla', digits: 2 },
            { label: 'Internal roads', value: r.roads, digits: 0 },
          ] : []}
          method="Back-to-back plot rows along parallel internal roads inside a peripheral road"
          formula={['plots per row = floor((W - 2 x peripheral) / frontage)', 'street block = road + 2 x plot depth; blocks = floor((D - 2 x peripheral + road) / street block)', 'saleable % = plots x frontage x depth / (W x D)']}
          sources={[formulaSource('Rectangular grid subdivision (geometric layout)')]}
          assumptions={['A rectangular block with roads parallel to its width.', 'No space is set aside here for open space, commercial or public uses; check those with Housing Scheme Land Use.', 'Corner chamfers and plot-end truncation are ignored.']}
        />
      </>}
    />
  );
}
