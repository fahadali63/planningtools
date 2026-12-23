// The FPro CAD engine: shapes, snapping and editing. Pure functions, no screen code.
// Every shape becomes a chain of pieces. A piece is a straight line, or an arc given by its "bulge":
// the tangent of a quarter of the arc's angle, as in DXF files (0 = straight, 1 = half circle, + = anticlockwise).
export type P = [number, number];
export interface Piece { a: P; b: P; k: number }
interface Base { id: string; layer: string; /** Only when it differs from the layer. */ color?: string }
export type Shape =
  | { t: 'path'; pts: P[]; bulge?: number[]; closed?: boolean }
  | { t: 'circle'; c: P; r: number }
  | { t: 'point'; p: P }
  | { t: 'text'; p: P; h: number; s: string; rot?: number; mid?: boolean }
  | { t: 'dim'; a: P; b: P; at: P; h: number; way: 'along' | 'x' | 'y' }
  | { t: 'hatch'; pts: P[]; bulge?: number[]; look: 'solid' | 'lines' | 'cross'; gap: number; rot: number };
export type Ent = Base & Shape;
export interface CadLayer { name: string; color: string; on: boolean; locked?: boolean; dash?: boolean; width?: number }
export type Unit = 'm' | 'ft' | 'mm';
export interface Drawing { fpro: 'cad'; unit: Unit; layers: CadLayer[]; ents: Ent[]; /** Set when the drawing sits on the real earth, in UTM metres. */ utm?: { zone: number; south: boolean } }
/** Metres in one drawing unit. */
export const METRES: Record<Unit, number> = { m: 1, ft: 0.3048, mm: 0.001 };

const TAU = 2 * Math.PI, EPS = 1e-9;
export const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k], sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]], dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cross = (a: P, b: P) => a[0] * b[1] - a[1] * b[0], dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1], unit = (a: P): P => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l]; }, left = (a: P): P => [-a[1], a[0]], mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const turn = (a: number) => ((a % TAU) + TAU) % TAU;
export const angle = (a: P, b: P) => Math.atan2(b[1] - a[1], b[0] - a[0]);

/** Centre, radius, start angle and signed sweep of a bulged piece. */
export function arcOf({ a, b, k }: Piece) { const d = sub(b, a), c = add(mid(a, b), left(d), (1 - k * k) / (4 * k)); return { c, r: dist(c, a), from: angle(c, a), sweep: 4 * Math.atan(k) }; }
/** A place on a piece: 0 is its start, 1 its end. */
export function on(p: Piece, t: number): P { if (Math.abs(p.k) < EPS) return add(p.a, sub(p.b, p.a), t); const { c, r, from, sweep } = arcOf(p), w = from + sweep * t; return [c[0] + r * Math.cos(w), c[1] + r * Math.sin(w)]; }
const chain = (pts: P[], bulge: number[] | undefined, closed?: boolean): Piece[] => pts.slice(0, closed ? undefined : -1).map((a, i) => ({ a, b: pts[(i + 1) % pts.length], k: bulge?.[i] ?? 0 })).filter((p) => dist(p.a, p.b) > EPS);
export function pieces(s: Shape): Piece[] {
  if (s.t === 'path') return chain(s.pts, s.bulge, s.closed); if (s.t === 'hatch') return chain(s.pts, s.bulge, true);
  if (s.t === 'circle') { const a: P = [s.c[0] + s.r, s.c[1]], b: P = [s.c[0] - s.r, s.c[1]]; return [{ a, b, k: 1 }, { a: b, b: a, k: 1 }]; } return [];
}
export const isClosed = (s: Shape) => s.t === 'circle' || (s.t === 'path' && !!s.closed);
/** Turns pieces back into the simplest shape. */
export const toPath = (q: Piece[], closed = false): Shape => ({ t: 'path', pts: [...q.map((p) => p.a), ...(closed ? [] : [q[q.length - 1].b])], ...(q.some((p) => p.k) ? { bulge: [...q.map((p) => p.k), ...(closed ? [] : [0])] } : {}), ...(closed ? { closed } : {}) });
/** An arc through three places. */
export function arc3(a: P, m: P, b: P): Shape {
  const s = cross(sub(m, a), sub(b, a)); if (Math.abs(s) < EPS * dist(a, b) ** 2 || dist(a, b) < EPS) throw new Error('These three points are in one line.');
  // The angle at the middle point is half of what the arc does not cover.
  const w = Math.acos(Math.max(-1, Math.min(1, dot(unit(sub(a, m)), unit(sub(b, m)))))), k = Math.tan((TAU - 2 * w) / 4); return { t: 'path', pts: [a, b], bulge: [s > 0 ? k : -k, 0] };
}
export function flat(q: Piece[], closed = false, step = Math.PI / 24): P[] { const out: P[] = []; for (const p of q) { const n = Math.abs(p.k) < EPS ? 1 : Math.max(2, Math.ceil(Math.abs(4 * Math.atan(p.k)) / step)); for (let i = 0; i < n; i++) out.push(on(p, i / n)); } if (q.length && !closed) out.push(q[q.length - 1].b); return out; }
export const pieceLength = (p: Piece) => { if (Math.abs(p.k) < EPS) return dist(p.a, p.b); const { r, sweep } = arcOf(p); return r * Math.abs(sweep); };
export const lengthOf = (s: Shape) => (s.t === 'dim' ? dimValue(s) : pieces(s).reduce((t, p) => t + pieceLength(p), 0));
/** Area by the shoelace formula plus the circle segment under each arc. */
export function areaOf(s: Shape): number { if (!isClosed(s) && s.t !== 'hatch') return 0; return Math.abs(signed(pieces(s))); }
const signed = (q: Piece[]) => { const o = q[0]?.a ?? [0, 0]; return q.reduce((t, p) => { let x = cross(sub(p.a, o), sub(p.b, o)) / 2; if (Math.abs(p.k) > EPS) { const { r, sweep } = arcOf(p); x += (r * r * (sweep - Math.sin(sweep))) / 2; } return t + x; }, 0); };
export function middleOf(s: Shape): P { const f = flat(pieces(s), true), o = f[0]; let A = 0, x = 0, y = 0; f.forEach((p, i) => { const a = sub(p, o), b = sub(f[(i + 1) % f.length], o), c = cross(a, b); A += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; }); return Math.abs(A) < EPS ? mid(f[0], f[f.length >> 1]) : [o[0] + x / (3 * A), o[1] + y / (3 * A)]; }
export const within = (p: P, s: Shape) => { const r = flat(pieces(s), true); let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

/** Closest place on a piece, with its position from 0 to 1. */
export function closest(p: Piece, q: P): { t: number; p: P; d: number } {
  let t: number; if (Math.abs(p.k) < EPS) { const v = sub(p.b, p.a); t = Math.max(0, Math.min(1, dot(sub(q, p.a), v) / (dot(v, v) || 1))); } else { const { c, from, sweep } = arcOf(p), w = angle(c, q), f = sweep > 0 ? turn(w - from) / sweep : turn(from - w) / -sweep; t = f <= 1 ? f : dist(q, p.a) < dist(q, p.b) ? 0 : 1; }
  const at = on(p, t); return { t, p: at, d: dist(at, q) };
}
/** Where two pieces meet. `free` lets a piece run on past its ends: the whole line or the whole circle. */
export function meet(p: Piece, q: Piece, free: [boolean, boolean] = [false, false]): P[] {
  const s = Math.abs(p.k) < EPS, u = Math.abs(q.k) < EPS; let out: P[] = [];
  if (s && u) { const d = sub(p.b, p.a), e = sub(q.b, q.a), x = cross(d, e); if (Math.abs(x) > EPS * Math.hypot(...d) * Math.hypot(...e)) out = [add(p.a, d, cross(sub(q.a, p.a), e) / x)]; }
  else if (s !== u) { const l = s ? p : q, { c, r } = arcOf(s ? q : p), d = unit(sub(l.b, l.a)), foot = add(l.a, d, dot(sub(c, l.a), d)), h = r * r - dist(foot, c) ** 2; if (h > -EPS * r * r) { const w = Math.sqrt(Math.max(0, h)); out = w < r * 1e-6 ? [foot] : [add(foot, d, w), add(foot, d, -w)]; } }
  else { const A = arcOf(p), B = arcOf(q), d = dist(A.c, B.c); if (d > EPS && d <= A.r + B.r + EPS && d >= Math.abs(A.r - B.r) - EPS) { const x = (d * d + A.r ** 2 - B.r ** 2) / (2 * d), h = Math.sqrt(Math.max(0, A.r ** 2 - x * x)), v = unit(sub(B.c, A.c)), m = add(A.c, v, x); out = h < A.r * 1e-6 ? [m] : [add(m, left(v), h), add(m, left(v), -h)]; } }
  const size = Math.max(dist(p.a, p.b), dist(q.a, q.b), 1e-6), near = (k: Piece, x: P) => closest(k, x).d < size * 1e-7; return out.filter((x) => (free[0] || near(p, x)) && (free[1] || near(q, x)));
}

// ---- Dimensions, hatches and what to draw
export const dimValue = (s: Extract<Shape, { t: 'dim' }>) => (s.way === 'x' ? Math.abs(s.b[0] - s.a[0]) : s.way === 'y' ? Math.abs(s.b[1] - s.a[1]) : dist(s.a, s.b));
export const say = (v: number, u: Unit) => { const n = u === 'mm' ? 0 : 2; return v.toFixed(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
export interface Draw { lines: Piece[]; fill?: P[]; texts: { p: P; h: number; s: string; rot: number; mid: boolean }[] }
/** Everything that is drawn for a shape. The screen, the picture, the PDF and the DXF file all use this one list. */
export function draw(s: Shape, u: Unit = 'm'): Draw {
  if (s.t === 'text') return { lines: [], texts: [{ p: s.p, h: s.h, s: s.s, rot: s.rot ?? 0, mid: !!s.mid }] };
  if (s.t === 'point') return { lines: [], texts: [] };
  if (s.t === 'dim') {
    const d: P = s.way === 'x' ? [1, 0] : s.way === 'y' ? [0, 1] : unit(sub(s.b, s.a)), n = left(d), foot = (p: P): P => add(p, n, dot(sub(s.at, p), n)), a = foot(s.a), b = foot(s.b), w = angle(a, b), flip = w > Math.PI / 2 + 1e-6 || w <= -Math.PI / 2 + 1e-6, rot = flip ? w + Math.PI : w, up: P = [-Math.sin(rot), Math.cos(rot)], tick: P = [Math.cos(rot + Math.PI / 4), Math.sin(rot + Math.PI / 4)], L = (x: P, y: P): Piece => ({ a: x, b: y, k: 0 });
    const ext = (p: P, q: P) => { const l = dist(p, q); if (l < s.h * 0.3) return []; const v = unit(sub(q, p)); return [L(add(p, v, s.h * 0.3), add(q, v, s.h * 0.5))]; };
    return { lines: [L(a, b), ...ext(s.a, a), ...ext(s.b, b), ...[a, b].map((p) => L(add(p, tick, s.h * 0.45), add(p, tick, -s.h * 0.45)))].filter((l) => dist(l.a, l.b) > EPS), texts: [{ p: add(mid(a, b), up, s.h * 0.85), h: s.h, s: say(dimValue(s), u), rot, mid: true }] };
  }
  if (s.t === 'hatch') { const ring = flat(pieces(s), true); return s.look === 'solid' ? { lines: [], fill: ring, texts: [] } : { lines: [...stripes(ring, s.gap, s.rot), ...(s.look === 'cross' ? stripes(ring, s.gap, s.rot + Math.PI / 2) : [])], texts: [] }; }
  return { lines: pieces(s), texts: [] };
}
function stripes(r: P[], gap: number, rot: number): Piece[] {
  if (!(gap > 0)) return []; const d: P = [Math.cos(rot), Math.sin(rot)], n = left(d), h = r.map((p) => dot(p, n)), lo = Math.min(...h), hi = Math.max(...h), out: Piece[] = [], step = Math.max(gap, (hi - lo) / 600);
  for (let y = (Math.floor(lo / step) + 0.5) * step; y < hi; y += step) { const x: number[] = []; r.forEach((p, i) => { const q = r[(i + 1) % r.length], a = h[i], b = h[(i + 1) % r.length]; if (a > y !== b > y) x.push(dot(p, d) + ((y - a) / (b - a)) * (dot(q, d) - dot(p, d))); }); x.sort((a, b) => a - b); for (let i = 0; i + 1 < x.length; i += 2) out.push({ a: [d[0] * x[i] + n[0] * y, d[1] * x[i] + n[1] * y], b: [d[0] * x[i + 1] + n[0] * y, d[1] * x[i + 1] + n[1] * y], k: 0 }); }
  return out;
}
export type Rect = [number, number, number, number];
export function extent(list: Shape[]): Rect | null {
  let r: Rect | null = null; const see = (p: P) => { r = r ? [Math.min(r[0], p[0]), Math.min(r[1], p[1]), Math.max(r[2], p[0]), Math.max(r[3], p[1])] : [p[0], p[1], p[0], p[1]]; };
  for (const s of list) { if (s.t === 'point') { see(s.p); continue; } if (s.t === 'circle') { see(add(s.c, [s.r, s.r])); see(add(s.c, [-s.r, -s.r])); continue; } if (s.t === 'hatch') { flat(pieces(s)).forEach(see); continue; } const d = draw(s); flat(d.lines).forEach(see); d.lines.forEach((l) => see(l.b)); for (const t of d.texts) corners(t).forEach(see); } return r;
}
const corners = (t: Draw['texts'][number]): P[] => { const w = t.s.length * t.h * 0.62, x = t.mid ? -w / 2 : 0, y = t.mid ? -t.h / 2 : 0, c = Math.cos(t.rot), s = Math.sin(t.rot); return ([[x, y], [x + w, y], [x + w, y + t.h], [x, y + t.h]] as P[]).map(([a, b]) => [t.p[0] + a * c - b * s, t.p[1] + a * s + b * c]); };

// ---- Picking and snapping
export function away(s: Shape, q: P): number {
  if (s.t === 'point') return dist(s.p, q); if (s.t === 'hatch') return within(q, s) ? 0 : Infinity; const d = draw(s), l = Math.min(Infinity, ...d.lines.map((p) => closest(p, q).d)); return Math.min(l, ...d.texts.map((t) => (within(q, { t: 'path', pts: corners(t), closed: true }) ? 0 : Infinity)));
}
/** Shapes in a box: whole ones only, or also those that are only touched. */
export function inBox(list: Ent[], [x0, y0, x1, y1]: Rect, touch: boolean): Ent[] {
  const inside = (p: P) => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1, box = chain([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], undefined, true);
  return list.filter((e) => { const b = extent([e]); if (!b || b[0] > x1 || b[2] < x0 || b[1] > y1 || b[3] < y0) return false; if (inside([b[0], b[1]]) && inside([b[2], b[3]])) return true; if (!touch) return false; const l = e.t === 'hatch' ? pieces(e) : draw(e).lines; return l.some((p) => inside(p.a) || inside(p.b) || box.some((q) => meet(p, q).length)) || draw(e).texts.some((t) => corners(t).some(inside)); });
}
export type SnapKind = 'end' | 'middle' | 'centre' | 'crossing' | 'square' | 'nearest';
export interface Snap { p: P; kind: SnapKind }
/** The best place to snap to within `reach` of the pointer. `from` is the last point, used for the square-to-line snap. */
export function snap(list: Shape[], q: P, reach: number, want: Set<SnapKind>, from?: P): Snap | null {
  let best: (Snap & { d: number }) | null = null; const RANK: Record<SnapKind, number> = { end: 0, crossing: 0.05, middle: 0.1, centre: 0.1, square: 0.2, nearest: 1 }, near: Piece[] = [], put = (p: P, kind: SnapKind) => { if (!want.has(kind)) return; const d = dist(p, q); if (d > reach) return; const v = d + RANK[kind] * reach * (kind === 'nearest' ? 5 : 1); if (!best || v < best.d) best = { p, kind, d: v }; };
  for (const s of list) {
    if (s.t === 'point' || s.t === 'text') { put(s.p, 'end'); continue; } if (s.t === 'dim') { put(s.a, 'end'); put(s.b, 'end'); continue; } if (s.t === 'hatch') continue;
    if (s.t === 'circle') { put(s.c, 'centre'); for (const v of [[1, 0], [0, 1], [-1, 0], [0, -1]] as P[]) put(add(s.c, v, s.r), 'end'); }
    for (const p of pieces(s)) { if (s.t !== 'circle') { put(p.a, 'end'); put(p.b, 'end'); put(on(p, 0.5), 'middle'); if (p.k) put(arcOf(p).c, 'centre'); } const c = closest(p, q); if (c.d <= reach) { near.push(p); put(c.p, 'nearest'); if (from) put(foot(p, from), 'square'); } }
    if (s.t === 'path' && s.closed && want.has('centre')) { const e = extent([s])!; if (q[0] > e[0] && q[0] < e[2] && q[1] > e[1] && q[1] < e[3]) put(middleOf(s), 'centre'); }
  }
  for (let i = 0; i < near.length && i < 40; i++) for (let j = i + 1; j < near.length && j < 40; j++) meet(near[i], near[j]).forEach((p) => put(p, 'crossing')); const b = best as Snap | null; return b && { p: b.p, kind: b.kind };
}
const foot = (p: Piece, q: P): P => { if (Math.abs(p.k) > EPS) return closest(p, q).p; const d = unit(sub(p.b, p.a)); return add(p.a, d, dot(sub(q, p.a), d)); };

// ---- Moving, turning, sizing
export interface Change { move?: P; turn?: { c: P; by: number }; size?: { c: P; by: number }; mirror?: { a: P; b: P } }
export function change<T extends Shape>(s: T, how: Change): T {
  const { move, turn: r, size, mirror } = how, f = (p: P): P => { let q = p; if (size) q = add(size.c, sub(q, size.c), size.by); if (r) { const c = Math.cos(r.by), n = Math.sin(r.by), v = sub(q, r.c); q = [r.c[0] + v[0] * c - v[1] * n, r.c[1] + v[0] * n + v[1] * c]; } if (mirror) { const d = unit(sub(mirror.b, mirror.a)), v = sub(q, mirror.a); q = add(add(mirror.a, d, 2 * dot(v, d)), v, -1); } return move ? add(q, move) : q; };
  const k = Math.abs(size?.by ?? 1), bulge = (b?: number[]) => (b ? { bulge: mirror ? b.map((x) => -x) : b } : {}), rot = (w = 0) => { const x = w + (r?.by ?? 0); return mirror ? (() => { const m = 2 * angle(mirror.a, mirror.b) - x, t = turn(m); return t > Math.PI / 2 + 1e-9 && t < 1.5 * Math.PI - 1e-9 ? m + Math.PI : m; })() : x; };
  switch (s.t) {
    case 'path': return { ...s, pts: s.pts.map(f), ...bulge(s.bulge) }; case 'hatch': return { ...s, pts: s.pts.map(f), ...bulge(s.bulge), gap: s.gap * k, rot: mirror ? 2 * angle(mirror.a, mirror.b) - s.rot : s.rot + (r?.by ?? 0) };
    case 'circle': return { ...s, c: f(s.c), r: s.r * k }; case 'point': return { ...s, p: f(s.p) }; case 'text': return { ...s, p: f(s.p), h: s.h * k, rot: rot(s.rot) };
    case 'dim': { const q = r && Math.abs(turn(r.by * 2)) > 1e-9 && s.way !== 'along' ? 'along' : r && s.way !== 'along' && Math.abs(Math.sin(r.by)) > 0.5 ? (s.way === 'x' ? 'y' : 'x') : s.way; return { ...s, a: f(s.a), b: f(s.b), at: f(s.at), h: s.h * k, way: q }; }
  } return s;
}
/** Handles that can be dragged to reshape one shape. */
export const grips = (s: Shape): P[] => (s.t === 'path' || s.t === 'hatch' ? s.pts : s.t === 'circle' ? [s.c, add(s.c, [s.r, 0])] : s.t === 'dim' ? [s.a, s.b, s.at] : [s.p]);
export function dragGrip<T extends Shape>(s: T, i: number, to: P): T { switch (s.t) { case 'path': case 'hatch': return { ...s, pts: s.pts.map((p, j) => (j === i ? to : p)) }; case 'circle': return i ? { ...s, r: Math.max(EPS, dist(s.c, to)) } : { ...s, c: to }; case 'dim': return { ...s, [(['a', 'b', 'at'] as const)[i]]: to }; } return { ...s, p: to }; }

// ---- Editing
const need = (s: Shape): Piece[] => { const q = pieces(s); if (!q.length || s.t === 'hatch') throw new Error('Pick a line, a polyline, an arc or a circle.'); return q; };
/** A copy at a distance, on the side of `side`. Corners stay sharp. */
export function offset(s: Shape, d: number, side: P): Shape {
  if (!(d > 0)) throw new Error('Enter a distance above 0.'); const q = need(s), closed = isClosed(s); if (s.t === 'circle') { const r = s.r + (dist(side, s.c) > s.r ? d : -d); if (r <= EPS) throw new Error('The distance is larger than the circle.'); return { ...s, r }; }
  let best = { d: Infinity, sg: 1 }; for (const p of q) { const c = closest(p, side); if (c.d < best.d - 1e-9) { const a = on(p, Math.max(0, c.t - 1e-4)), b = on(p, Math.min(1, c.t + 1e-4)); best = { d: c.d, sg: cross(sub(b, a), sub(side, c.p)) >= 0 ? 1 : -1 }; } }
  if (closed) best.sg = (signed(q) > 0 ? 1 : -1) * (within(side, s) ? 1 : -1);
  const w = d * best.sg, moved = q.map((p): Piece => { if (Math.abs(p.k) < EPS) { const n = left(unit(sub(p.b, p.a))); return { a: add(p.a, n, w), b: add(p.b, n, w), k: 0 }; } const { c, r } = arcOf(p), R = r - w * Math.sign(p.k); if (R <= EPS) throw new Error('The distance is too large for this curve.'); return { a: add(c, unit(sub(p.a, c)), R), b: add(c, unit(sub(p.b, c)), R), k: p.k }; });
  const join = (i: number, j: number): P => { const v = q[i].b, x = meet(moved[i], moved[j], [true, true]).sort((m, n) => dist(m, v) - dist(n, v))[0]; return x && dist(x, v) < d * 12 ? x : mid(moved[i].b, moved[j].a); };
  const n = q.length, start = q.map((_, i) => (i ? join(i - 1, i) : closed && n > 1 ? join(n - 1, 0) : moved[0].a)), end = q.map((_, i) => (i < n - 1 ? start[i + 1] : closed && n > 1 ? start[0] : moved[n - 1].b));
  const out = moved.map((p, i): Piece => { const a = start[i], b = end[i]; if (Math.abs(p.k) < EPS) { if (dot(sub(b, a), sub(q[i].b, q[i].a)) < 0) throw new Error('The distance is too large for this shape.'); return { a, b, k: 0 }; } const { c } = arcOf(p), sw = p.k > 0 ? turn(angle(c, b) - angle(c, a)) : -turn(angle(c, a) - angle(c, b)); return { a, b, k: Math.tan(sw / 4) }; }); return toPath(out, closed);
}
/** Part of a chain between two positions, where position 2.5 is half way along the third piece. */
function part(q: Piece[], from: number, to: number): Piece[] { const out: Piece[] = []; for (let i = Math.floor(from); i < to && i < q.length; i++) { const a = Math.max(0, from - i), b = Math.min(1, to - i); if (b - a < 1e-9) continue; const p = q[i]; out.push(a < 1e-9 && b > 1 - 1e-9 ? p : { a: on(p, a), b: on(p, b), k: p.k ? Math.tan(Math.atan(p.k) * (b - a)) : 0 }); } return out.filter((p) => dist(p.a, p.b) > EPS); }
const spot = (q: Piece[], at: P) => { let b = { u: 0, d: Infinity }; q.forEach((p, i) => { const c = closest(p, at); if (c.d < b.d) b = { u: i + c.t, d: c.d }; }); return b.u; };
/** Cuts away the part under `at`, up to the shapes that cross it. Gives back what is left. */
export function trim(s: Shape, others: Shape[], at: P): Shape[] {
  const q = need(s), u = spot(q, at), n = q.length, cuts: number[] = []; q.forEach((p, i) => others.forEach((o) => o.t !== 'hatch' && pieces(o).forEach((x) => meet(p, x).forEach((m) => cuts.push(i + closest(p, m).t))))); const c = [...new Set(cuts.map((x) => +x.toFixed(9)))].sort((a, b) => a - b), closed = isClosed(s);
  if (closed) { const k = c.filter((x) => x < n - 1e-9 || !c.includes(0)); if (k.length < 2) throw new Error('This closed shape must be crossed in at least two places.'); const lo = [...k].reverse().find((x) => x <= u) ?? k[k.length - 1] - n, hi = k.find((x) => x > u) ?? k[0] + n; return [toPath(part([...q, ...q], hi % n, (hi % n) + n - (hi - lo)))]; }
  const lo = [...c].reverse().find((x) => x <= u && x > 1e-7), hi = c.find((x) => x > u && x < n - 1e-7); if (lo === undefined && hi === undefined) throw new Error('Nothing crosses this line here.');
  return [lo === undefined ? [] : part(q, 0, lo), hi === undefined ? [] : part(q, hi, n)].filter((x) => x.length).map((x) => toPath(x));
}
/** Runs the end nearest to `at` on until it meets another shape. */
export function extend(s: Shape, others: Shape[], at: P): Shape {
  const q = need(s); if (isClosed(s)) throw new Error('A closed shape has no end to extend.'); const last = spot(q, at) > q.length / 2, p = last ? q[q.length - 1] : q[0], e = last ? p.b : p.a, hits: { p: P; d: number }[] = [];
  const straight = Math.abs(p.k) < EPS, d = straight ? unit(last ? sub(p.b, p.a) : sub(p.a, p.b)) : null, A = straight ? null : arcOf(p);
  for (const o of others) if (o.t !== 'hatch') for (const x of pieces(o)) for (const m of meet(p, x, [true, false])) { const go = d ? dot(sub(m, e), d) : (() => { const w = turn((angle(A!.c, m) - angle(A!.c, e)) * (p.k > 0 === last ? 1 : -1)); return w * A!.r; })(); if (go > 1e-7) hits.push({ p: m, d: go }); }
  const h = hits.sort((a, b) => a.d - b.d)[0]; if (!h) throw new Error('This end does not reach any other shape.'); const k = straight ? 0 : Math.tan((Math.abs(A!.sweep) + h.d / A!.r) / 4) * Math.sign(p.k); if (!straight && Math.abs(A!.sweep) + h.d / A!.r >= TAU) throw new Error('This end does not reach any other shape.');
  const np = last ? { a: p.a, b: h.p, k } : { a: h.p, b: p.b, k }; return toPath(last ? [...q.slice(0, -1), np] : [np, ...q.slice(1)]);
}
/** Rounds (radius) or cuts (flat) the corner between two straight lines, or one corner of a polyline. Radius 0 makes a sharp corner. */
export function corner(s1: Ent, at1: P, s2: Ent, at2: P, r: number, flatCut = false): { drop: string[]; add: Shape[] } {
  if (r < 0) throw new Error('Enter 0 or more.'); const q1 = need(s1), q2 = need(s2), i = Math.min(q1.length - 1, Math.floor(spot(q1, at1))), j = Math.min(q2.length - 1, Math.floor(spot(q2, at2))), a = q1[i], b = q2[j]; if (a.k || b.k) throw new Error('Pick two straight lines.');
  const x = meet(a, b, [true, true])[0]; if (!x) throw new Error('These two lines are parallel.'); const dir = (p: Piece, at: P) => { const d = unit(sub(p.b, p.a)); return dot(sub(at, x), d) >= 0 ? d : ([-d[0], -d[1]] as P); }, u = dir(a, at1), v = dir(b, at2), w = Math.acos(Math.max(-1, Math.min(1, dot(u, v)))), T = r === 0 ? 0 : flatCut ? r : r / Math.tan(w / 2), p1 = add(x, u, T), p2 = add(x, v, T), k = r === 0 || flatCut ? 0 : Math.tan((Math.PI - w) / 4) * (cross([-u[0], -u[1]], v) > 0 ? 1 : -1);
  const far = (p: Piece, d: P) => (dot(sub(p.a, x), d) > dot(sub(p.b, x), d) ? p.a : p.b), room = (p: Piece, d: P) => dot(sub(far(p, d), x), d); if (T > room(a, u) - EPS || T > room(b, v) - EPS) throw new Error('This is too large for these lines.');
  if (s1.id === s2.id) { const n = q1.length, closed = isClosed(s1), c = j === (i + 1) % n && (closed || j > i) ? j : i === (j + 1) % n && (closed || i > j) ? i : -1; if (c < 0 || i === j) throw new Error('Pick two sides that meet.'); const prev = (c - 1 + n) % n, first = c === j, s = first ? p1 : p2, e = first ? p2 : p1, nq = q1.map((p) => ({ ...p })); nq[prev].b = s; nq[c].a = e; if (T > EPS) nq.splice(c, 0, { a: s, b: e, k: first ? k : -k }); return { drop: [s1.id], add: [toPath(c === 0 && T > EPS ? [...nq.slice(1), nq[0]] : nq, closed)] }; }
  if (q1.length > 1 || q2.length > 1) throw new Error('Pick two single lines, or two sides of the same polyline.'); return { drop: [s1.id, s2.id], add: [{ t: 'path', pts: [far(a, u), p1] }, { t: 'path', pts: [far(b, v), p2] }, ...(T > EPS ? [toPath([{ a: p1, b: p2, k }])] : [])] };
}
export function split(s: Shape, at: P): Shape[] { const q = need(s), u = spot(q, at); if (isClosed(s)) return [toPath(part([...q, ...q], u, u + q.length))]; const out = [part(q, 0, u), part(q, u, q.length)].filter((x) => x.length); if (out.length < 2) throw new Error('Pick a place between the two ends.'); return out.map((x) => toPath(x)); }
/** Breaks a shape into its single parts. */
export function explode(s: Shape, u: Unit = 'm'): Shape[] { if (s.t === 'path') { const q = pieces(s); if (q.length < 2) throw new Error('This is already a single line.'); return q.map((p) => toPath([p])); } if (s.t === 'dim' || (s.t === 'hatch' && s.look !== 'solid')) { const d = draw(s, u); return [...d.lines.map((p) => toPath([p])), ...d.texts.map((t): Shape => ({ t: 'text', ...t }))]; } throw new Error('This shape has no smaller parts.'); }
/** Joins open lines whose ends touch into longer polylines, closed where they come round. */
export function join(list: Shape[], gap: number): Shape[] {
  const pool = list.map(need), out: Shape[] = [], back = (q: Piece[]) => [...q].reverse().map((p): Piece => ({ a: p.b, b: p.a, k: -p.k })); list.forEach((s) => { if (isClosed(s)) throw new Error('Pick open lines only.'); });
  while (pool.length) { let q = pool.shift()!; for (let go = true; go;) { go = false; for (let i = 0; i < pool.length; i++) { const r = pool[i], e = q[q.length - 1].b, s = q[0].a, a = r[0].a, b = r[r.length - 1].b; if (dist(e, a) <= gap) q = [...q, ...r]; else if (dist(e, b) <= gap) q = [...q, ...back(r)]; else if (dist(s, b) <= gap) q = [...r, ...q]; else if (dist(s, a) <= gap) q = [...back(r), ...q]; else continue; pool.splice(i, 1); go = true; break; } } out.push(toPath(q, q.length > 1 && dist(q[0].a, q[q.length - 1].b) <= gap)); }
  if (out.length === list.length) throw new Error('No ends touch each other.'); return out;
}
/** Splits a four-sided plot block into equal plots along its first side. */
export function plots(block: Shape, across: number, rows: number): P[][] {
  if (block.t !== 'path' || !block.closed || block.pts.length !== 4 || block.bulge?.some(Boolean)) throw new Error('Pick a closed shape with four straight sides.'); if (!Number.isInteger(across) || !Number.isInteger(rows) || across < 1 || rows < 1 || across * rows > 2000) throw new Error('Use whole numbers, up to 2,000 plots.');
  const [a, b, c, d] = block.pts, at = (u: number, v: number): P => { const x = add(a, sub(b, a), u), y = add(d, sub(c, d), u); return add(x, sub(y, x), v); }; return Array.from({ length: rows * across }, (_, i) => { const x = i % across, y = Math.floor(i / across); return [at(x / across, y / rows), at((x + 1) / across, y / rows), at((x + 1) / across, (y + 1) / rows), at(x / across, (y + 1) / rows)]; });
}
/** Reads a typed place: "12,5", "@3,4" from the last point, "@10<45" by length and angle, or a length in the direction of the pointer. */
export function typed(text: string, last: P | undefined, pointer: P): P | null {
  const s = text.trim().replace(/\s+/g, ''), n = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)', g = (r: string) => new RegExp(`^${r}$`).exec(s); let m;
  if ((m = g(`(@?)(${n}),(${n})`))) { const v: P = [+m[2], +m[3]]; return m[1] ? (last ? add(last, v) : null) : v; } if ((m = g(`@?(${n})<(${n})`))) return last ? add(last, [Math.cos((+m[2] * Math.PI) / 180), Math.sin((+m[2] * Math.PI) / 180)], +m[1]) : null;
  if ((m = g(`(${n})`)) && last) return add(last, unit(sub(pointer, last)), +m[1]); return null;
}
