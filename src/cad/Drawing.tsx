// The plan as a drawing in feet: pan, zoom, pick, measure. North is up. It draws what the CAD engine sends and works nothing out itself.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import type { Plan, Pt, Site } from '../engine/cad';

export const ROADS: [string, string, string][] = [['major', 'Main road', '#b9bdc6'], ['collector', 'Collector', '#c8ccd3'], ['ring', 'Loop road', '#c8ccd3'], ['local', 'Street', '#d9dce1']];
export const USES: [string, string, string][] = [['park', 'Park and green', '#a9d18e'], ['graveyard', 'Graveyard', '#7f9f8b'], ['commercial', 'Commercial', '#e06a5c'], ['religious', 'Mosque and community', '#6fa8d6'], ['institutional', 'School', '#8f8bd0'], ['health', 'Health', '#d58bbd'], ['utility_power', 'Grid station', '#8d8f97'], ['utility', 'Utility and office', '#a5a7ae'], ['flats', 'Low-cost flats', '#d9a441']];
const SIZE = ['#fff3c9', '#ffe79c', '#fbd96e', '#f3c64b', '#e4b03a', '#cc972b'];
export const sizesOf = (p: Plan) => [...new Set(p.plots.map((q) => q.s))].sort((a, b) => a - b), sizeColor = (p: Plan, s: number) => SIZE[Math.min(sizesOf(p).indexOf(s), SIZE.length - 1)];
const ring = (r: Pt[]) => (r.length ? `M${r.map(([x, y]) => `${x} ${-y}`).join('L')}Z` : ''), poly = (g: Pt[][]) => g.map(ring).join('');
export const inside = ([x, y]: Pt, r: Pt[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
export const middle = (r: Pt[]): Pt => { const x = r.map((p) => p[0]), y = r.map((p) => p[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };

const Art = memo(function Art({ plan, trees }: { plan: Plan; trees: boolean }) {
  return (
    <g strokeLinejoin="round">
      {plan.site.map((g, i) => <path key={i} d={poly(g)} fill="#eef0ec" fillRule="evenodd" />)}
      {ROADS.map(([k, , c]) => <path key={k} d={(plan.roads[k] ?? []).map(poly).join('')} fill={c} fillRule="evenodd" />)}
      {plan.zones.map((z, i) => <path key={i} d={z.g.map(poly).join('')} fill={(USES.find((u) => u[0] === z.c) ?? USES[7])[2]} fillRule="evenodd" stroke="#0f0f11" strokeOpacity={0.35} strokeWidth={0.7} vectorEffect="non-scaling-stroke" />)}
      {trees && plan.street && <><path d={plan.street.green.map(ring).join('')} fill="#bfdcaa" /><path d={plan.street.walk.map(poly).join('')} fill="#efe9df" fillRule="evenodd" /></>}
      {sizesOf(plan).map((s) => <path key={s} d={plan.plots.filter((p) => p.s === s).map((p) => ring(p.g)).join('')} fill={sizeColor(plan, s)} stroke="#4a4a50" strokeWidth={0.7} vectorEffect="non-scaling-stroke" />)}
      <path d={plan.shops.map((p) => ring(p.g)).join('')} fill="#e06a5c" stroke="#4a4a50" strokeWidth={0.7} vectorEffect="non-scaling-stroke" />
      {trees && plan.street?.tree.map(([x, y], i) => <circle key={i} cx={x} cy={-y} r={7} fill="#5f9e55" fillOpacity={0.75} />)}
    </g>
  );
});

export interface Mark { pts: Pt[]; closed?: boolean }
interface View { x: number; y: number; w: number }
export function Drawing({ site, plan, trees, sizes, names, pick, picked, marks, sketch, cross, onPoint }: { site: Site; plan?: Plan; trees: boolean; sizes: boolean; names: boolean; /** Plot numbers to show as chosen. */ pick: number[]; picked?: Pt[]; marks: Mark[]; sketch: Pt[]; cross: boolean; onPoint: (p: Pt) => void }) {
  const box = useRef<HTMLDivElement>(null), [px, setPx] = useState<[number, number]>([800, 600]), [v, setV] = useState<View>({ x: 0, y: 0, w: 1000 }), [at, setAt] = useState<Pt | null>(null), hands = useRef(new Map<number, [number, number]>()), moved = useRef(false), own = useRef(false), down = useRef<[number, number]>([0, 0]);
  const b = useMemo(() => { const x = site.ft.map((p) => p[0]), y = site.ft.map((p) => -p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; }, [site.ft]);
  const h = (v.w * px[1]) / px[0], ft = v.w / px[0];
  const fit = useCallback(() => { own.current = false; const r = box.current?.getBoundingClientRect(); if (!r?.width || !r.height) return; const w = Math.max((b[2] - b[0]) * 1.16, (((b[3] - b[1]) * 1.2) * r.width) / r.height); setPx([r.width, r.height]); setV({ w, x: (b[0] + b[2] - w) / 2, y: (b[1] + b[3] - (w * r.height) / r.width) / 2 }); }, [b]);
  useEffect(() => { fit(); }, [fit]);
  useEffect(() => { const o = new ResizeObserver(([e]) => { const { width, height } = e.contentRect; if (width && height && !own.current) return fit(); if (width && height) setPx((o) => { if (o[0] === width && o[1] === height) return o; setV((q) => { const k = q.w / o[0], w = k * width; return { w, x: q.x + (q.w - w) / 2, y: q.y + (k * o[1] - k * height) / 2 }; }); return [width, height]; }); }); o.observe(box.current!); return () => o.disconnect(); }, [fit]);
  const zoom = useCallback((k: number, cx = 0.5, cy = 0.5) => { own.current = true; setV((q) => { const w = Math.min(Math.max(q.w * k, 40), (b[2] - b[0] + b[3] - b[1]) * 6), r = box.current!.getBoundingClientRect(), a = r.height / r.width; return { w, x: q.x + (q.w - w) * cx, y: q.y + (q.w - w) * a * cy }; }); }, [b]);
  useEffect(() => { const el = box.current!, f = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }; el.addEventListener('wheel', f, { passive: false }); return () => el.removeEventListener('wheel', f); }, [zoom]);
  const point = (e: { clientX: number; clientY: number }): Pt => { const r = box.current!.getBoundingClientRect(); return [v.x + (e.clientX - r.left) * ft, -(v.y + (e.clientY - r.top) * ft)]; };
  const move = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') setAt(point(e)); const was = hands.current.get(e.pointerId); if (!was) return; if (Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) > 5) moved.current = true; if (!moved.current) return;
    const other = [...hands.current].find(([id]) => id !== e.pointerId)?.[1]; hands.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (other) { const r = box.current!.getBoundingClientRect(), a = Math.hypot(was[0] - other[0], was[1] - other[1]), c = Math.hypot(e.clientX - other[0], e.clientY - other[1]); if (c > 10) zoom(a / c, ((e.clientX + other[0]) / 2 - r.left) / r.width, ((e.clientY + other[1]) / 2 - r.top) / r.height); } else own.current = true, setV((q) => ({ ...q, x: q.x - (e.clientX - was[0]) * ft, y: q.y - (e.clientY - was[1]) * ft }));
  };
  const seen = ([x, y]: Pt) => x > v.x && x < v.x + v.w && -y > v.y && -y < v.y + h, tag = (n: number) => n * ft, step = [10, 20, 50, 100, 200, 500, 1000, 2000].find((s) => s / ft > 70) ?? 5000;
  const near = plan && ft < 0.85 ? plan.plots.filter((p) => seen(middle(p.g))) : [];
  return (
    <div ref={box} className="paper relative h-full w-full touch-none overflow-hidden bg-[#fff] text-[#0f0f11]" style={{ cursor: cross ? 'crosshair' : 'grab' }}
      onPointerDown={(e) => { if ((e.target as Element).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); if (!hands.current.size) { moved.current = false; down.current = [e.clientX, e.clientY]; } else moved.current = true; hands.current.set(e.pointerId, [e.clientX, e.clientY]); }}
      onPointerMove={move} onPointerLeave={() => setAt(null)} onPointerCancel={(e) => hands.current.delete(e.pointerId)} onPointerUp={(e) => { if (!hands.current.delete(e.pointerId) || hands.current.size) return; if (!moved.current) onPoint(point(e)); }}>
      <svg role="img" aria-label={plan ? `${plan.name} plan with ${plan.plots_total} plots` : `Boundary of ${site.name}`} className="paper" width={px[0]} height={px[1]} viewBox={`${v.x} ${v.y} ${v.w} ${h}`} style={{ display: 'block' }}>
        {plan ? <Art plan={plan} trees={trees} /> : <path d={ring(site.ft)} fill="#eef0ec" />}
        <path d={ring(site.ft)} fill="none" stroke="#0f0f11" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray="14 4 3 4" />
        {sizes && site.ft.map((p, i) => { const q = site.ft[(i + 1) % site.ft.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len / ft < 60) return null; const c = middle(site.ft), m: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], n: Pt = [(q[1] - p[1]) / len, (p[0] - q[0]) / len], s = (m[0] - c[0]) * n[0] + (m[1] - c[1]) * n[1] < 0 ? -1 : 1, o: Pt = [m[0] + n[0] * s * tag(13), m[1] + n[1] * s * tag(13)]; let a = (-Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI; if (a > 90) a -= 180; if (a < -90) a += 180; return <text key={i} x={o[0]} y={-o[1]} transform={`rotate(${a} ${o[0]} ${-o[1]})`} fontSize={tag(11)} textAnchor="middle" dominantBaseline="middle" className="num" fontWeight={600}>{len.toFixed(0)} ft</text>; })}
        {marks.map((m, i) => <path key={i} d={`M${m.pts.map(([x, y]) => `${x} ${-y}`).join('L')}`} fill="none" stroke="#2377b8" strokeWidth={2.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />)}
        {plan && <circle cx={plan.entrance[0]} cy={-plan.entrance[1]} r={tag(6)} fill="#f25c54" stroke="#fff" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
        {names && plan && ft < 6 && plan.zones.filter((z) => z.k > ft * 0.7).flatMap((z, i) => z.g.slice(0, 1).map((g) => { const c = middle(g[0]); return seen(c) && inside(c, g[0]) ? <text key={i} x={c[0]} y={-c[1]} fontSize={tag(10.5)} textAnchor="middle" fontWeight={600} paintOrder="stroke" stroke="#fff" strokeWidth={tag(2.5)}>{z.l}</text> : null; }))}
        {names && plan && ft < 4 && plan.roadlabels.map((r, i) => <text key={i} x={r.p[0]} y={-r.p[1]} transform={`rotate(${-r.r} ${r.p[0]} ${-r.p[1]})`} fontSize={tag(10)} textAnchor="middle" dominantBaseline="middle" fontWeight={600} paintOrder="stroke" stroke="#fff" strokeWidth={tag(2.5)}>{r.l}</text>)}
        {near.map((p) => { const c = middle(p.g); return <text key={p.n} x={c[0]} y={-c[1]} fontSize={Math.min(tag(11), 11)} textAnchor="middle" className="num" fontWeight={600}>{p.n}{ft < 0.4 && <tspan x={c[0]} dy="1.25em" fontWeight={500} fontSize={Math.min(tag(9.5), 8)}>{p.w}′ × {p.d}′</tspan>}</text>; })}
        {plan?.plots.filter((p) => pick.includes(p.n)).map((p) => <path key={p.n} d={ring(p.g)} fill="#f25c54" fillOpacity={0.35} stroke="#c93b33" strokeWidth={3} vectorEffect="non-scaling-stroke" />)}
        {picked && <path d={ring(picked)} fill="#f25c54" fillOpacity={0.2} stroke="#c93b33" strokeWidth={3} vectorEffect="non-scaling-stroke" />}
        {sketch.length > 0 && <><path d={`M${sketch.map(([x, y]) => `${x} ${-y}`).join('L')}`} fill="none" stroke="#c93b33" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />{sketch.map(([x, y], i) => <circle key={i} cx={x} cy={-y} r={tag(4)} fill="#fff" stroke="#c93b33" strokeWidth={2} vectorEffect="non-scaling-stroke" />)}</>}
      </svg>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-[10px] bg-[#fff]/85 px-2 py-1 text-[11px] font-semibold"><div className="num" style={{ width: step / ft, borderBottom: '2px solid #0f0f11', borderLeft: '2px solid #0f0f11', borderRight: '2px solid #0f0f11', height: 6 }} />{step} ft{at && <span className="num ml-3 font-medium text-[#5c5f66]">{at[0].toFixed(0)}, {at[1].toFixed(0)}</span>}</div>
      <svg aria-label="North is up" role="img" className="paper pointer-events-none absolute right-4 top-4" width="30" height="44" viewBox="0 0 30 44"><path d="M15 2 24 30 15 24 6 30Z" fill="#0f0f11" /><text x="15" y="43" fontSize="12" fontWeight="700" textAnchor="middle" fill="#0f0f11">N</text></svg>
      <div className="absolute bottom-3 right-3 flex flex-col gap-1.5">{([[Plus, 'Zoom in', () => zoom(0.7)], [Minus, 'Zoom out', () => zoom(1.4)], [Maximize, 'Show the whole site', fit]] as const).map(([I, n, f]) => <button key={n} type="button" aria-label={n} title={n} onClick={f} className="grid size-10 place-items-center rounded-full border border-[#e3e5e8] bg-[#fff] hover:bg-[#f3f4f6]"><I size={16} strokeWidth={1.75} /></button>)}</div>
    </div>
  );
}
