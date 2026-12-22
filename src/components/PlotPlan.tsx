// Dimensioned plot plan drawn from rule values. The road is on the left, so the front of the plot faces left and the rear is on the right.
import { fmt } from '../lib/format';

export interface PlotPlanProps {
  width: number;   // plot frontage, ft
  depth: number;   // plot depth, ft
  front: number | null; rear: number | null; sideLeft: number | null; sideRight: number | null;
  road?: number | null;
  setbackRef?: string; coverageRef?: string;
  coveragePct?: number | null;
  theme?: 'dark' | 'light';
  /** Draw the setback lines in once when the drawing appears. */
  animate?: boolean;
  className?: string;
}

const CORAL = '#f25c54', INK = '#0f0f11', TEXT = '#5c5f66';
const mono = { fontFamily: '"JetBrains Mono Variable", ui-monospace, Consolas, monospace', fontSize: 12, fill: TEXT } as const;

export function PlotPlan({ width, depth, front, rear, sideLeft, sideRight, road, setbackRef, coverageRef, coveragePct, animate = false, className = '' }: PlotPlanProps) {
  const VW = 680, VH = 380, padL = 116, padR = 84, padT = 34, padB = 74;
  const s = Math.min((VW - padL - padR) / depth, (VH - padT - padB) / width);
  const pw = depth * s, ph = width * s;
  const x0 = padL + (VW - padL - padR - pw) / 2, y0 = padT + (VH - padT - padB - ph) / 2;
  const f = front ?? 0, r = rear ?? 0, sl = sideLeft ?? 0, sr = sideRight ?? 0;
  const bx = x0 + f * s, by = y0 + sl * s, bw = Math.max(0, pw - (f + r) * s), bh = Math.max(0, ph - (sl + sr) * s);
  const buildable = Math.max(0, (width - sl - sr) * (depth - f - r));
  const pct = (buildable / (width * depth)) * 100;
  const mid = by + bh / 2, label = `Buildable ${fmt(buildable, 0)} sq ft`, lw = label.length * 7.2 + 24;
  const inside = bw > lw + 12 && bh > 60;
  const tick = (x1: number, y1: number, x2: number, y2: number) => (
    <g stroke="#8e9198" strokeWidth={1}><line x1={x1} y1={y1} x2={x2} y2={y2} />
      {x1 === x2 ? <><line x1={x1 - 4} x2={x1 + 4} y1={y1} y2={y1} /><line x1={x1 - 4} x2={x1 + 4} y1={y2} y2={y2} /></> : <><line y1={y1 - 4} y2={y1 + 4} x1={x1} x2={x1} /><line y1={y1 - 4} y2={y1 + 4} x1={x2} x2={x2} /></>}</g>
  );
  const strip = (x: number, w: number, a: string, b: string) => w <= 0 ? null : w > 52
    ? <g><text x={x + w / 2} y={mid - 4} textAnchor="middle" style={mono}>{a}</text><text x={x + w / 2} y={mid + 12} textAnchor="middle" style={mono}>{b}</text></g>
    : <text x={x + w / 2 + 4} y={mid} textAnchor="middle" transform={`rotate(-90 ${x + w / 2 + 4} ${mid})`} style={mono}>{a} {b}</text>;

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className={`${animate ? 'plot-draw ' : ''}${className}`} role="img" aria-label={`Plot ${fmt(width, 1)} by ${fmt(depth, 1)} ft with building line ${f} ft, rear ${r} ft, side ${sl || sr} ft; buildable footprint ${fmt(buildable, 0)} sq ft`}>
      {/* road */}
      <rect x={x0 - 92} y={y0 - 14} width={44} height={ph + 28} rx={3} fill="#e3e5e8" />
      <text x={x0 - 66} y={y0 + ph / 2} textAnchor="middle" transform={`rotate(-90 ${x0 - 66} ${y0 + ph / 2})`} fontSize={12.5} fontWeight={600} fill={INK}>{road ? `${road} ft road` : 'Road'}</text>
      {/* plot, setback strips and the area the building may use */}
      <rect x={x0} y={y0} width={pw} height={ph} fill="#fff" />
      <rect x={x0} y={y0} width={pw} height={ph} fill="#8e9198" fillOpacity={0.16} />
      {bw > 0 && bh > 0 && <><rect x={bx} y={by} width={bw} height={bh} fill="#fff" /><rect x={bx} y={by} width={bw} height={bh} fill={CORAL} fillOpacity={0.14} /><rect x={bx} y={by} width={bw} height={bh} fill="none" stroke={CORAL} strokeWidth={1.5} strokeDasharray={animate ? undefined : '6 4'} pathLength={animate ? 1 : undefined} className="setback" /></>}
      <rect x={x0} y={y0} width={pw} height={ph} rx={2} fill="none" stroke={INK} strokeWidth={1.75} />
      {strip(x0, f * s, 'Front', `${f} ft`)}
      {strip(bx + bw, r * s, 'Rear', `${r} ft`)}
      {sl > 0 && <text x={x0 + pw - 6} y={y0 + Math.max(12, (sl * s) / 2 + 4)} textAnchor="end" style={mono}>side {sl} ft</text>}
      {sr > 0 && <text x={x0 + pw - 6} y={y0 + ph - Math.max(3, (sr * s) / 2 - 4)} textAnchor="end" style={mono}>side {sr} ft</text>}
      {inside ? (
        <g><rect x={bx + bw / 2 - lw / 2} y={mid - 22} width={lw} height={28} rx={14} fill={CORAL} /><text x={bx + bw / 2} y={mid - 3.5} textAnchor="middle" fontSize={13} fontWeight={600} fill="#fff">{label}</text>
          <text x={bx + bw / 2} y={mid + 24} textAnchor="middle" style={mono}>{fmt(pct, 0)}% of plot{coveragePct ? ` · cap ${coveragePct}%` : ''}</text></g>
      ) : <text x={x0 + pw / 2} y={y0 - 12} textAnchor="middle" fontSize={13} fontWeight={600} fill={INK}>{label} · {fmt(pct, 0)}% of plot</text>}
      {/* dimensions */}
      {tick(x0 + pw + 22, y0, x0 + pw + 22, y0 + ph)}<text x={x0 + pw + 32} y={y0 + ph / 2 + 4} style={{ ...mono, fill: INK }}>{fmt(width, 1)} ft</text>
      {tick(x0, y0 + ph + 22, x0 + pw, y0 + ph + 22)}<text x={x0 + pw / 2} y={y0 + ph + 41} textAnchor="middle" style={{ ...mono, fill: INK }}>{fmt(depth, 1)} ft</text>
      {(setbackRef || coverageRef) && <text x={VW / 2} y={VH - 8} textAnchor="middle" style={{ ...mono, fontSize: 11 }}>{[setbackRef && `setbacks ${setbackRef}`, coverageRef && `cap ${coverageRef}`].filter(Boolean).join('   ')}</text>}
    </svg>
  );
}
