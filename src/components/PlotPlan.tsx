// Dimensioned plot plan drawn from rule values. Front (road) at the bottom, rear at the top.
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

export function PlotPlan({ width, depth, front, rear, sideLeft, sideRight, road, setbackRef, coverageRef, coveragePct, theme = 'light', animate = false, className = '' }: PlotPlanProps) {
  const dark = theme === 'dark';
  const ink = dark ? '#ffffff' : '#1c1c1e';
  const plan = dark ? '#96969c' : '#1c1c1e';
  const fill = '#96969c';
  const muted = dark ? 'rgba(255,255,255,0.55)' : '#66666b';
  const faint = dark ? 'rgba(255,255,255,0.14)' : 'rgba(28,28,30,0.12)';

  // Fit the plot into a fixed drawing area.
  const VW = 420, VH = 520, padL = 64, padR = 56, padT = 56, padB = 104;
  const s = Math.min((VW - padL - padR) / width, (VH - padT - padB) / depth);
  const pw = width * s, pd = depth * s;
  const x0 = padL + (VW - padL - padR - pw) / 2, y0 = padT;
  const f = front ?? 0, r = rear ?? 0, sl = sideLeft ?? 0, sr = sideRight ?? 0;
  const bx = x0 + sl * s, by = y0 + r * s, bw = Math.max(0, pw - (sl + sr) * s), bh = Math.max(0, pd - (f + r) * s);
  const buildable = Math.max(0, (width - sl - sr) * (depth - f - r));
  const pct = (buildable / (width * depth)) * 100;
  const roadY = y0 + pd + 22;

  const Tick = ({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) => {
    const v = x1 === x2;
    return (
      <g stroke={muted} strokeWidth={1}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} />
        {v ? (<><line x1={x1 - 4} y1={y1} x2={x1 + 4} y2={y1} /><line x1={x2 - 4} y1={y2} x2={x2 + 4} y2={y2} /></>)
           : (<><line x1={x1} y1={y1 - 4} x2={x1} y2={y1 + 4} /><line x1={x2} y1={y2 - 4} x2={x2} y2={y2 + 4} /></>)}
      </g>
    );
  };
  const label = { fontFamily: 'ui-monospace, "Cascadia Mono", Consolas, monospace', fontSize: 11, fill: muted } as const;
  const strong = { ...label, fill: ink } as const;

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className={`${animate ? 'plot-draw ' : ''}${className}`} role="img" aria-label={`Plot ${fmt(width, 1)} by ${fmt(depth, 1)} ft with building line ${f} ft, rear ${r} ft, side ${sl || sr} ft; buildable footprint ${fmt(buildable, 0)} sq ft`}>
      <defs>
        <pattern id={`hatch-${theme}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" stroke={fill} strokeWidth="1" strokeOpacity={dark ? 0.55 : 0.75} />
        </pattern>
      </defs>

      {/* road */}
      <rect x={16} y={roadY} width={VW - 32} height={44} fill={faint} rx={4} />
      <line x1={24} y1={roadY + 22} x2={VW - 24} y2={roadY + 22} stroke={muted} strokeWidth={1} strokeDasharray="10 8" />
      <text x={24} y={roadY + 62} style={label}>{road ? `${road} ft right of way` : 'Road'}</text>

      {/* plot boundary */}
      <rect x={x0} y={y0} width={pw} height={pd} fill="none" stroke={ink} strokeWidth={1.5} />

      {/* buildable footprint */}
      {bw > 0 && bh > 0 && (
        <g>
          <rect x={bx} y={by} width={bw} height={bh} fill={dark ? 'rgba(110,110,118,0.08)' : 'rgba(110,110,118,0.16)'} />
          <rect x={bx} y={by} width={bw} height={bh} fill={`url(#hatch-${theme})`} />
          <rect x={bx} y={by} width={bw} height={bh} fill="none" stroke={plan} strokeWidth={1.25} pathLength={1} className="setback" />
          <text x={bx + bw / 2} y={by + bh / 2 - 6} textAnchor="middle" style={{ ...strong, fontSize: 12 }}>{fmt(buildable, 0)} sq ft</text>
          <text x={bx + bw / 2} y={by + bh / 2 + 12} textAnchor="middle" style={label}>{fmt(pct, 0)}% of plot{coveragePct ? ` · cap ${coveragePct}%` : ''}</text>
          {coverageRef && <text x={bx + bw / 2} y={by + bh / 2 + 28} textAnchor="middle" style={label}>{coverageRef}</text>}
        </g>
      )}

      {/* plot width (top) */}
      <Tick x1={x0} y1={y0 - 24} x2={x0 + pw} y2={y0 - 24} />
      <text x={x0 + pw / 2} y={y0 - 32} textAnchor="middle" style={strong}>{fmt(width, 1)} ft</text>
      {/* plot depth (left) */}
      <Tick x1={x0 - 28} y1={y0} x2={x0 - 28} y2={y0 + pd} />
      <text x={x0 - 36} y={y0 + pd / 2} textAnchor="middle" style={strong} transform={`rotate(-90 ${x0 - 36} ${y0 + pd / 2})`}>{fmt(depth, 1)} ft</text>

      {/* rear space */}
      {r > 0 && (<><Tick x1={bx + bw - 14} y1={y0} x2={bx + bw - 14} y2={by} /><text x={bx + bw - 22} y={y0 + (r * s) / 2 + 4} textAnchor="end" style={label}>rear {r} ft</text></>)}
      {/* building line (front) */}
      {f > 0 && (<><Tick x1={bx + 14} y1={by + bh} x2={bx + 14} y2={y0 + pd} /><text x={bx + 22} y={by + bh + (f * s) / 2 + 4} style={label}>building line {f} ft</text></>)}
      {/* side spaces */}
      {sl > 0 && (<><Tick x1={x0} y1={by + bh - 18} x2={bx} y2={by + bh - 18} /><text x={x0 + 2} y={by + bh - 26} style={label}>{sl}</text></>)}
      {sr > 0 && (<><Tick x1={bx + bw} y1={by + 30} x2={x0 + pw} y2={by + 30} /><text x={x0 + pw + 6} y={by + 34} style={label}>side {sr} ft</text></>)}

      {setbackRef && <text x={x0 + pw} y={y0 + pd + 14} textAnchor="end" style={label}>{setbackRef}</text>}
    </svg>
  );
}
