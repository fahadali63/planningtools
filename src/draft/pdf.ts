// A PDF sheet of the drawing, to a true scale.
import { draw, extent, flat, METRES, type Drawing, type P } from '../calc/cad';
import { INK } from '../calc/cadFiles';

export const PAPER: Record<string, [number, number]> = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], A0: [1189, 841] };
export const SCALES = [50, 100, 200, 250, 500, 1000, 1250, 2000, 2500, 5000, 10000, 20000, 50000];
const M = 12, FOOT = 20;
/** Millimetres on paper for one drawing unit at 1 : `scale`. */
const mm = (d: Drawing, scale: number) => (METRES[d.unit] * 1000) / scale;
export const shownOf = (d: Drawing) => d.ents.filter((e) => d.layers.find((l) => l.name === e.layer)?.on !== false);
/** The largest usual scale that fits the sheet. */
export function fits(d: Drawing, paper: string): number { const b = extent(shownOf(d)); if (!b) return SCALES[1]; const [W, H] = PAPER[paper]; return SCALES.find((s) => (b[2] - b[0]) * mm(d, s) <= W - 2 * M && (b[3] - b[1]) * mm(d, s) <= H - 2 * M - FOOT) ?? Math.ceil(Math.max(((b[2] - b[0]) * mm(d, 1)) / (W - 2 * M), ((b[3] - b[1]) * mm(d, 1)) / (H - 2 * M - FOOT)) / 10000) * 10000; }
export async function sheet(d: Drawing, o: { paper: string; scale: number; title: string; by: string }): Promise<Blob> {
  const list = shownOf(d), b = extent(list); if (!b) throw new Error('The drawing is empty.'); if (!(o.scale > 0)) throw new Error('The scale must be above 0.'); const [W, H] = PAPER[o.paper], k = mm(d, o.scale), w = (b[2] - b[0]) * k, h = (b[3] - b[1]) * k; if (w > W - 2 * M + 0.01 || h > H - 2 * M - FOOT + 0.01) throw new Error(`The drawing does not fit on ${o.paper} at 1:${o.scale}. Use 1:${fits(d, o.paper)} or larger paper.`);
  const { jsPDF } = await import('jspdf'), pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [W, H] }), x0 = M + (W - 2 * M - w) / 2, y0 = M + (H - 2 * M - FOOT - h) / 2, to = (p: P): P => [x0 + (p[0] - b[0]) * k, y0 + h - (p[1] - b[1]) * k];
  const words = (s: string, x: number, y: number, size: number, rot: number, mid: boolean, color: string) => {
    if (/^[\x20-\x7e\xa0-\xff]*$/.test(s)) { pdf.setFontSize(size * 2.8346 * 1.38); pdf.setTextColor(color); const a = (rot * Math.PI) / 180, W2 = mid ? pdf.getTextWidth(s) / 2 : 0, drop = mid ? size * 0.5 : 0; pdf.text(s, x - W2 * Math.cos(a) + drop * Math.sin(a), y + W2 * Math.sin(a) + drop * Math.cos(a), { angle: rot }); return; }
    // The PDF's own letters are Latin only, so Urdu goes in as a small picture.
    const c = document.createElement('canvas'), q = c.getContext('2d')!, px = 64; q.font = `500 ${px}px sans-serif`; c.width = Math.ceil(q.measureText(s).width) + 8; c.height = px * 1.8; q.font = `500 ${px}px sans-serif`; q.fillStyle = color; q.textBaseline = 'middle'; q.fillText(s, 4, c.height / 2); const f = (size * 1.38) / px, iw = c.width * f, ih = c.height * f, a = (rot * Math.PI) / 180, cx = mid ? x : x + (iw / 2) * Math.cos(a) - (size / 2) * Math.sin(a), cy = mid ? y : y - (iw / 2) * Math.sin(a) - (size / 2) * Math.cos(a);
    // jsPDF turns a picture round its lower left corner, so that corner is worked out from the middle.
    pdf.addImage(c.toDataURL('image/png'), 'PNG', cx - (iw / 2) * Math.cos(a) + (ih / 2) * Math.sin(a), cy + (iw / 2) * Math.sin(a) + (ih / 2) * Math.cos(a) - ih, iw, ih, undefined, 'FAST', rot);
  };
  for (const e of list) {
    const l = d.layers.find((x) => x.name === e.layer), color = e.color ?? l?.color ?? INK, g = draw(e, d.unit); pdf.setDrawColor(color); pdf.setFillColor(color); pdf.setLineWidth((l?.width ?? 1.4) * 0.15); pdf.setLineDashPattern(l?.dash ? [2, 1.2] : [], 0);
    const run = (pts: P[], style: string, shut: boolean) => { const q = pts.map(to); pdf.lines(q.slice(1).map((p, i) => [p[0] - q[i][0], p[1] - q[i][1]]), q[0][0], q[0][1], [1, 1], style, shut); }; if (g.fill) { const G = pdf as unknown as { GState: new (o: object) => unknown; setGState: (s: unknown) => void }; G.setGState(new G.GState({ opacity: 0.35 })); run(g.fill, 'F', true); G.setGState(new G.GState({ opacity: 1 })); }
    for (const p of g.lines) run(flat([p], false, Math.PI / 60), 'S', false); if (e.t === 'point') { const [x, y] = to(e.p); pdf.circle(x, y, 0.5, 'F'); } for (const t of g.texts) { const [x, y] = to(t.p); words(t.s, x, y, t.h * k, (t.rot * 180) / Math.PI, t.mid, color); }
  }
  pdf.setLineDashPattern([], 0); pdf.setDrawColor(INK); pdf.setLineWidth(0.35); pdf.rect(M - 5, M - 5, W - 2 * M + 10, H - 2 * M + 10); const y = H - M - FOOT + 9; pdf.setLineWidth(0.2); pdf.line(M - 5, y - 4, W - M + 5, y - 4); words(o.title || 'Drawing', M, y + 3, 3, 0, false, INK); words([o.by, new Date().toLocaleDateString('en-GB')].filter(Boolean).join(', '), M, y + 9, 2, 0, false, '#5c5f66');
  const step = [1, 2, 5].flatMap((n) => [n, n * 10, n * 100, n * 1000]).sort((a, c) => a - c).find((s) => (s * 1000) / o.scale >= 12) ?? 5000, bar = (step * 1000) / o.scale, bx = W - M - bar * 2 - 16; for (const i of [0, 1]) { pdf.setFillColor(i ? '#ffffff' : INK); pdf.rect(bx + i * bar, y + 1, bar, 1.6, 'FD'); } [0, step, step * 2].forEach((v, i) => words(`${v}${i === 2 ? ' m' : ''}`, bx + i * bar, y + 6, 1.6, 0, true, INK));
  words(`Scale 1:${o.scale.toLocaleString('en-US')} on ${o.paper}`, bx - 80, y + 3, 2.2, 0, false, INK); words('Advisory. Planning-level estimate. Confirm with the relevant authority.', bx - 80, y + 9, 1.5, 0, false, '#5c5f66'); return pdf.output('blob');
}
