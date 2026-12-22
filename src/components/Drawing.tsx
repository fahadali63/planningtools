// Shared drawing kit for tool illustrations, in the PlotPlan language:
// ink outlines, grey hatch for the thing that matters, mono dimension labels.
import type { ReactNode } from 'react';

export const INK = '#0f0f11';
export const MUTED = '#5c5f66';
export const FAINT = 'rgba(15,15,17,0.12)';
/** Grey mark for the part that matters (named for the accent it replaced). */
export const MUSTARD = '#f25c54';
/** Between good and bad: near a limit. Only for status, never decoration. */
export const WARN = '#b7791f';
export const WATER = '#3d5f91';
export const GOOD = '#23a26d';
export const BAD = '#c8323a';

export const lbl = { fontFamily: '"JetBrains Mono Variable", ui-monospace, Consolas, monospace', fontSize: 11, fill: MUTED } as const;
export const lblInk = { ...lbl, fill: INK } as const;

/** Frame for every drawing: a titled figure with an SVG of fixed aspect. */
export function Figure({ title, note, w, h, label, children }: { title: string; note?: ReactNode; w: number; h: number; label: string; children: ReactNode }) {
  return (
    <figure className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">
      <figcaption className="mb-3 flex items-baseline gap-3">
        <span className="text-sm font-medium text-navy-950">{title}</span>
        {note && <span className="font-mono text-[11px] text-slate-500">{note}</span>}
      </figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={label}>
        <Hatch />
        {children}
      </svg>
    </figure>
  );
}

export function Hatch({ id = 'fp-hatch', color = MUSTARD }: { id?: string; color?: string }) {
  return (
    <defs>
      <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="7" stroke={color} strokeWidth="1" strokeOpacity="0.8" />
      </pattern>
      <pattern id={`${id}-ink`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <line x1="0" y1="0" x2="0" y2="6" stroke={INK} strokeWidth="0.75" strokeOpacity="0.35" />
      </pattern>
    </defs>
  );
}

/** Dimension line with end ticks and a centred label. */
export function Dim({ x1, y1, x2, y2, text, offset = 12, side = 1 }: { x1: number; y1: number; x2: number; y2: number; text: string; offset?: number; side?: 1 | -1 }) {
  const v = Math.abs(x1 - x2) < 0.01;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return (
    <g>
      <g stroke={MUTED} strokeWidth={1}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} />
        {v ? (<><line x1={x1 - 4} y1={y1} x2={x1 + 4} y2={y1} /><line x1={x2 - 4} y1={y2} x2={x2 + 4} y2={y2} /></>)
          : (<><line x1={x1} y1={y1 - 4} x2={x1} y2={y1 + 4} /><line x1={x2} y1={y2 - 4} x2={x2} y2={y2 + 4} /></>)}
      </g>
      {v
        ? <text x={mx - side * offset} y={my} textAnchor="middle" style={lbl} transform={`rotate(-90 ${mx - side * offset} ${my})`}>{text}</text>
        : <text x={mx} y={my - side * (offset - 8)} textAnchor="middle" style={lbl}>{text}</text>}
    </g>
  );
}

/** North arrow. */
export function North({ x, y, size = 18 }: { x: number; y: number; size?: number }) {
  return (
    <g>
      <path d={`M${x},${y - size} L${x + size * 0.4},${y + size * 0.4} L${x},${y + size * 0.15} L${x - size * 0.4},${y + size * 0.4} Z`} fill={INK} />
      <text x={x} y={y - size - 4} textAnchor="middle" style={lblInk}>N</text>
    </g>
  );
}

/** Scale bar of `len` units drawn at `px` pixels. */
export function ScaleBar({ x, y, px, text }: { x: number; y: number; px: number; text: string }) {
  return (
    <g>
      <rect x={x} y={y} width={px / 2} height={4} fill={INK} />
      <rect x={x + px / 2} y={y} width={px / 2} height={4} fill="none" stroke={INK} />
      <text x={x} y={y + 16} style={lbl}>0</text>
      <text x={x + px} y={y + 16} textAnchor="end" style={lbl}>{text}</text>
    </g>
  );
}

/** Simple person silhouette for scale, height h px. */
export function Person({ x, y, h = 28, color = INK }: { x: number; y: number; h?: number; color?: string }) {
  const r = h * 0.11;
  return (
    <g stroke={color} strokeWidth={1.25} fill="none" strokeLinecap="round">
      <circle cx={x} cy={y - h + r} r={r} />
      <line x1={x} y1={y - h + 2 * r} x2={x} y2={y - h * 0.42} />
      <line x1={x} y1={y - h * 0.42} x2={x - h * 0.14} y2={y} />
      <line x1={x} y1={y - h * 0.42} x2={x + h * 0.14} y2={y} />
      <line x1={x - h * 0.17} y1={y - h * 0.68} x2={x + h * 0.17} y2={y - h * 0.68} />
    </g>
  );
}

/** Tree in elevation: trunk and round crown. */
export function TreeElev({ x, y, h = 40 }: { x: number; y: number; h?: number }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y - h * 0.45} stroke={MUTED} strokeWidth={1.5} />
      <circle cx={x} cy={y - h * 0.7} r={h * 0.3} fill="rgba(47,125,79,0.14)" stroke={GOOD} strokeWidth={1} />
    </g>
  );
}

/** Car in elevation for street sections. */
export function CarElev({ x, y, w = 36 }: { x: number; y: number; w?: number }) {
  const h = w * 0.36;
  return (
    <g fill="none" stroke={INK} strokeWidth={1}>
      <path d={`M${x - w / 2},${y - h * 0.3} L${x - w / 2},${y - h * 0.65} L${x - w * 0.25},${y - h * 0.7} L${x - w * 0.12},${y - h} L${x + w * 0.2},${y - h} L${x + w * 0.32},${y - h * 0.7} L${x + w / 2},${y - h * 0.6} L${x + w / 2},${y - h * 0.3} Z`} />
      <circle cx={x - w * 0.28} cy={y - h * 0.22} r={h * 0.22} fill="#fff" />
      <circle cx={x + w * 0.28} cy={y - h * 0.22} r={h * 0.22} fill="#fff" />
    </g>
  );
}

/** Fit a set of [x,y] points into a box; returns a projector (y flipped so north is up). */
export function fitter(pts: [number, number][], W: number, H: number, pad = 24) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const s = Math.min((W - 2 * pad) / Math.max(1e-9, maxX - minX), (H - 2 * pad) / Math.max(1e-9, maxY - minY));
  const ox = pad + (W - 2 * pad - (maxX - minX) * s) / 2, oy = pad + (H - 2 * pad - (maxY - minY) * s) / 2;
  return { s, p: (q: [number, number]) => [ox + (q[0] - minX) * s, H - (oy + (q[1] - minY) * s)] as [number, number] };
}
