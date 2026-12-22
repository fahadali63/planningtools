// Small plot drawing computed from the tool's own corner points.
import type { Point } from '../calc/plot';
import { fmt } from '../lib/format';

export function PlotShape({ points, unit, center, className = '' }: { points: Point[]; unit: string; center?: string; className?: string }) {
  if (points.length < 3 || points.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const w = Math.max(...xs) - minX, h = Math.max(...ys) - minY;
  if (!(w > 0 && h > 0)) return null;
  const VW = 320, VH = 150, pad = 36;
  const k = Math.min((VW - pad * 2) / w, (VH - pad * 1.4) / h);
  const ox = (VW - w * k) / 2, oy = (VH - h * k) / 2;
  const P = points.map((p) => ({ x: ox + (p.x - minX) * k, y: VH - oy - (p.y - minY) * k }));
  const cx = P.reduce((a, p) => a + p.x, 0) / P.length, cy = P.reduce((a, p) => a + p.y, 0) / P.length;
  const sides = P.map((p, i) => {
    const q = P[(i + 1) % P.length];
    const a = points[i], b = points[(i + 1) % points.length];
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const len = Math.hypot(mx - cx, my - cy) || 1;
    return { x: mx + ((mx - cx) / len) * 8, y: my + ((my - cy) / len) * 8, anchor: Math.abs(mx - cx) < 12 ? 'middle' : mx > cx ? 'start' : 'end', down: my > cy, text: `${fmt(Math.hypot(b.x - a.x, b.y - a.y), 1)} ${unit}` };
  });
  const label = { fontFamily: '"JetBrains Mono Variable", ui-monospace, Consolas, monospace', fontSize: 11, fill: '#5c5f66' } as const;
  // Label every side of a simple plot; with many corners keep the drawing readable.
  const shown = points.length > 6 ? [] : points.length === 4 && isRectangle(points) ? sides.slice(2) : sides;
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className={className} role="img" aria-label={`Plot drawing, ${points.length} corners${center ? `, ${center}` : ''}`}>
      <polygon points={P.map((p) => `${p.x},${p.y}`).join(' ')} fill="rgba(242,92,84,0.18)" stroke="#0f0f11" strokeWidth={1.5} strokeLinejoin="round" />
      {shown.map((s, i) => <text key={i} x={s.x} y={s.y + (s.down ? 8 : 0)} textAnchor={s.anchor as 'start' | 'middle' | 'end'} style={label}>{s.text}</text>)}
      {center ? <text x={cx} y={cy + 4} textAnchor="middle" style={{ ...label, fill: '#0f0f11', fontSize: 12 }}>{center}</text> : null}
    </svg>
  );
}

/** Corners listed as bottom left, bottom right, top right, top left of an upright box. */
function isRectangle(p: Point[]) {
  return p[0].y === p[1].y && p[1].x === p[2].x && p[2].y === p[3].y && p[3].x === p[0].x;
}
