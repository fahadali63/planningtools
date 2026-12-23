// Draws the CAD sheet on a canvas. Only what is in view is drawn.
import { draw, extent, flat, grips, type Drawing, type Ent, type P, type Rect, type Shape, type Snap } from '../calc/cad';
import { INK } from '../calc/cadFiles';

export interface View { x: number; y: number; k: number } // the middle of the screen in drawing units, and pixels for each unit
export interface Look { dark: boolean; grid: boolean; sel: Set<string>; ghost: Shape[]; box?: { a: P; b: P }; snap?: Snap | null; guide?: [P, P] | null; cross?: P | null }
const known = new WeakMap<Ent, Rect | null>(); export const boxOf = (e: Ent) => { let b = known.get(e); if (b === undefined) known.set(e, (b = extent([e]))); return b; };
/** 1, 2 or 5 times a power of ten that is at least `px` pixels wide. */
export const gridStep = (k: number, px = 14) => { const u = px / k, p = 10 ** Math.floor(Math.log10(u)); return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= u)!; };

export function paint(c: CanvasRenderingContext2D, W: number, H: number, v: View, d: Drawing, look: Look) {
  const to = (p: P): P => [W / 2 + (p[0] - v.x) * v.k, H / 2 - (p[1] - v.y) * v.k], see: Rect = [v.x - W / 2 / v.k, v.y - H / 2 / v.k, v.x + W / 2 / v.k, v.y + H / 2 / v.k], ink = (s: string) => (look.dark && s.toLowerCase() === INK ? '#f3f4f6' : s), accent = '#f25c54';
  c.fillStyle = look.dark ? '#151518' : '#ffffff'; c.fillRect(0, 0, W, H);
  if (look.grid) { const s = gridStep(v.k); for (const [step, tone] of [[s, look.dark ? '#1f1f24' : '#f1f2f4'], [s * 5, look.dark ? '#2c2c33' : '#e1e3e7']] as const) { c.strokeStyle = tone; c.lineWidth = 1; c.beginPath(); for (let x = Math.ceil(see[0] / step) * step; x < see[2]; x += step) { const [q] = to([x, 0]); c.moveTo(Math.round(q) + 0.5, 0); c.lineTo(Math.round(q) + 0.5, H); } for (let y = Math.ceil(see[1] / step) * step; y < see[3]; y += step) { const q = to([0, y])[1]; c.moveTo(0, Math.round(q) + 0.5); c.lineTo(W, Math.round(q) + 0.5); } c.stroke(); } }
  const trace = (pts: P[]) => pts.forEach((p, i) => { const [x, y] = to(p); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
  const shape = (s: Shape, color: string, width: number, dash: number[]) => {
    const g = draw(s, d.unit); c.strokeStyle = c.fillStyle = color; c.lineWidth = width; c.setLineDash(dash); if (g.fill) { c.globalAlpha *= 0.35; c.beginPath(); trace(g.fill); c.fill(); c.globalAlpha /= 0.35; }
    if (g.lines.length) { c.beginPath(); for (const p of g.lines) trace(p.k ? flat([p], false, Math.max(0.02, Math.min(0.26, 3 / Math.sqrt(Math.max(1, v.k * Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1])))))) : [p.a, p.b]); c.stroke(); } c.setLineDash([]);
    if (s.t === 'point') { const [x, y] = to(s.p); c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
    for (const t of g.texts) { const px = t.h * v.k * 1.38, [x, y] = to(t.p); if (px < 3) continue; c.save(); c.translate(x, y); c.rotate(-t.rot); c.font = `500 ${px}px "Plus Jakarta Sans Variable", sans-serif`; c.textAlign = t.mid ? 'center' : 'left'; c.textBaseline = t.mid ? 'middle' : 'alphabetic'; c.fillText(t.s, 0, 0); c.restore(); }
  };
  const layers = new Map(d.layers.map((l) => [l.name, l])), chosen: Ent[] = [];
  for (const e of d.ents) { const l = layers.get(e.layer); if (l && !l.on) continue; const b = boxOf(e); if (!b || b[2] < see[0] || b[0] > see[2] || b[3] < see[1] || b[1] > see[3]) continue; if (look.sel.has(e.id)) { chosen.push(e); continue; } c.globalAlpha = l?.locked ? 0.45 : 1; shape(e, ink(e.color ?? l?.color ?? INK), l?.width ?? 1.4, l?.dash ? [9, 6] : []); }
  c.globalAlpha = 1; for (const e of chosen) shape(e, accent, 2.2, []);
  if (chosen.length && chosen.length <= 40) for (const e of chosen) for (const p of grips(e)) { const [x, y] = to(p); c.fillStyle = '#ffffff'; c.strokeStyle = accent; c.lineWidth = 1.6; c.beginPath(); c.rect(x - 4, y - 4, 8, 8); c.fill(); c.stroke(); }
  c.globalAlpha = 0.85; for (const s of look.ghost) shape(s, accent, 1.6, []); c.globalAlpha = 1;
  if (look.guide) { c.strokeStyle = accent; c.globalAlpha = 0.6; c.lineWidth = 1; c.setLineDash([4, 5]); c.beginPath(); trace(look.guide); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
  if (look.box) { const [x, y] = to(look.box.a), [m, n] = to(look.box.b), touch = m < x; c.fillStyle = touch ? 'rgba(26,120,66,.12)' : 'rgba(47,111,222,.12)'; c.strokeStyle = touch ? '#1a7842' : '#2f6fde'; c.lineWidth = 1; c.setLineDash(touch ? [5, 4] : []); c.beginPath(); c.rect(x, y, m - x, n - y); c.fill(); c.stroke(); c.setLineDash([]); }
  if (look.cross) { const [x, y] = to(look.cross); c.strokeStyle = look.dark ? '#8b8c95' : '#5c5f66'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 14, y + 0.5); c.lineTo(x + 14, y + 0.5); c.moveTo(x + 0.5, y - 14); c.lineTo(x + 0.5, y + 14); c.stroke(); }
  if (look.snap) { const [x, y] = to(look.snap.p), k = look.snap.kind; c.strokeStyle = '#1a7842'; c.lineWidth = 2; c.beginPath(); if (k === 'end') c.rect(x - 6, y - 6, 12, 12); else if (k === 'centre') c.arc(x, y, 6, 0, 7); else if (k === 'middle') { c.moveTo(x, y - 7); c.lineTo(x + 7, y + 5); c.lineTo(x - 7, y + 5); c.closePath(); } else if (k === 'crossing') { c.moveTo(x - 6, y - 6); c.lineTo(x + 6, y + 6); c.moveTo(x + 6, y - 6); c.lineTo(x - 6, y + 6); } else if (k === 'square') { c.moveTo(x - 6, y - 6); c.lineTo(x - 6, y + 6); c.lineTo(x + 6, y + 6); c.moveTo(x - 6, y); c.lineTo(x, y); c.lineTo(x, y + 6); } else { c.moveTo(x - 6, y - 6); c.lineTo(x + 6, y - 6); c.lineTo(x - 6, y + 6); c.lineTo(x + 6, y + 6); c.closePath(); } c.stroke(); }
}
