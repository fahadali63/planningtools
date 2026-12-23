// Pictures of the Satellite Monitor: the map overlay, a finished map sheet and the PDF report.
import type { Area } from '../components/LandMap';
import type { LngLat } from '../calc/geo';
import { mercatorRows } from '../calc/indicators';
import { enlarge } from './landOutput';
import type { Grid } from '../calc/landcover';

export type Paint = (i: number) => [number, number, number, number];
export interface Legend { title: string; rows?: { color: string; label: string }[]; colors?: string[]; lo?: string; hi?: string }
export interface Sheet { grid: Grid; paint: Paint; area: Area; title: string; sub: string; legend: Legend | null; credit: string }
function cells(g: Grid, paint: Paint, flat: boolean): OffscreenCanvas {
  const c = new OffscreenCanvas(g.w, g.h), x = c.getContext('2d')!, im = x.createImageData(g.w, g.h), rows = flat ? null : mercatorRows(g.h, g.box[1], g.box[3]);
  for (let y = 0; y < g.h; y++) { const r = (rows ? rows[y] : y) * g.w; for (let k = 0; k < g.w; k++) im.data.set(paint(r + k), (y * g.w + k) * 4); }
  x.putImageData(im, 0, 0); return c;
}
/** Picture for the web map, in its projection. */
export const overlay = async (g: Grid, paint: Paint) => URL.createObjectURL(await enlarge(cells(g, paint, false)).convertToBlob());

const FONT = '"Plus Jakarta Sans Variable", "Segoe UI", sans-serif', round = (v: number) => { const p = 10 ** Math.floor(Math.log10(v)), k = v / p; return (k >= 5 ? 5 : k >= 2 ? 2 : 1) * p; };
/** Splits a text into lines that fit. */
function wrap(x: CanvasRenderingContext2D, t: string, w: number): string[] { const out: string[] = []; let line = ''; for (const k of t.split(' ')) { const n = line ? `${line} ${k}` : k; if (line && x.measureText(n).width > w) { out.push(line); line = k; } else line = n; } return [...out, line]; }
/** A finished map with title, legend, north arrow, scale bar and source. `width` in pixels. */
export function drawSheet(s: Sheet, width: number): HTMLCanvasElement {
  const u = width / 1000, M = 40 * u, [w, so, e, n] = s.grid.box, cos = Math.cos((((so + n) / 2) * Math.PI) / 180), side = 230 * u, mw = width - 2 * M - side - 24 * u, ratio = (n - so) / ((e - w) * cos), mh = Math.min(mw * 1.25, Math.max(mw * 0.55, mw * ratio)), k = Math.min(mw / ((e - w) * cos), mh / (n - so)), iw = (e - w) * cos * k, ih = (n - so) * k;
  const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = width; x.font = `700 ${26 * u}px ${FONT}`; const head = wrap(x, s.title, width - 2 * M); x.font = `${11 * u}px ${FONT}`; const foot = wrap(x, `${s.credit}. Made with FPro Tools. Advisory. Planning-level estimate. Confirm with the relevant authority.`, width - 2 * M), top = M + head.length * 32 * u + 26 * u;
  c.height = Math.ceil(top + mh + 24 * u + foot.length * 15 * u + M * 0.7); const text = (t: string, X: number, Y: number, size: number, weight = 400, color = '#0f0f11') => { x.font = `${weight} ${size * u}px ${FONT}`; x.fillStyle = color; x.fillText(t, X, Y); };
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); head.forEach((t, i) => text(t, M, M + 20 * u + i * 32 * u, 26, 700)); text(s.sub, M, top - 14 * u, 13, 400, '#5c5f66');
  const X0 = M + (mw - iw) / 2, Y0 = top + (mh - ih) / 2; x.fillStyle = '#f3f4f6'; x.fillRect(M, top, mw, mh); x.imageSmoothingEnabled = false; x.drawImage(cells(s.grid, s.paint, true), X0, Y0, iw, ih);
  if (s.area.shape) { x.save(); x.beginPath(); x.rect(M, top, mw, mh); x.clip(); x.strokeStyle = '#0f0f11'; x.lineWidth = 1.4 * u; for (const f of s.area.shape) { x.beginPath(); for (const r of f.coords as LngLat[][]) { r.forEach((p, i) => { const a = X0 + (p[0] - w) * cos * k, b = Y0 + (n - p[1]) * k; if (i) x.lineTo(a, b); else x.moveTo(a, b); }); x.closePath(); } x.stroke(); } x.restore(); }
  x.strokeStyle = '#0f0f11'; x.lineWidth = u; x.strokeRect(M, top, mw, mh);
  const R = M + mw + 24 * u; let y = top + 14 * u;
  x.fillStyle = '#0f0f11'; x.beginPath(); x.moveTo(R + 16 * u, y); x.lineTo(R + 28 * u, y + 38 * u); x.lineTo(R + 16 * u, y + 30 * u); x.lineTo(R + 4 * u, y + 38 * u); x.closePath(); x.fill(); text('N', R + 10.5 * u, y + 58 * u, 16, 700); y += 92 * u;
  const L = s.legend; if (L) {
    x.font = `700 ${14 * u}px ${FONT}`; wrap(x, L.title, side).forEach((t) => { text(t, R, y, 14, 700); y += 19 * u; }); y += 2 * u;
    if (L.colors) { const g = x.createLinearGradient(R, 0, R + side - 10 * u, 0); L.colors.forEach((q, i) => g.addColorStop(i / (L.colors!.length - 1), q)); x.fillStyle = g; x.fillRect(R, y, side - 10 * u, 16 * u); y += 32 * u; text(L.lo ?? '', R, y, 12); x.font = `400 ${12 * u}px ${FONT}`; text(L.hi ?? '', R + side - 10 * u - x.measureText(L.hi ?? '').width, y, 12); y += 28 * u; }
    for (const r of L.rows ?? []) { x.fillStyle = r.color; x.fillRect(R, y - 10 * u, 18 * u, 13 * u); text(r.label, R + 26 * u, y + 1 * u, 12); y += 21 * u; } y += 10 * u;
  }
  const mPer = 111320 / k, bar = round(150 * u * mPer), px = bar / mPer; x.fillStyle = '#0f0f11'; x.fillRect(R, y, px / 2, 6 * u); x.strokeRect(R, y, px, 6 * u); text(bar >= 1000 ? `${bar / 1000} km` : `${bar} m`, R, y + 24 * u, 12); y += 50 * u;
  text(`${n.toFixed(3)}°N`, R, y, 11, 400, '#5c5f66'); text(`${so.toFixed(3)}°N`, R, y + 15 * u, 11, 400, '#5c5f66'); text(`${w.toFixed(3)} to ${e.toFixed(3)}°E`, R, y + 30 * u, 11, 400, '#5c5f66');
  foot.forEach((t, i) => text(t, M, top + mh + 28 * u + i * 15 * u, 11, 400, '#5c5f66')); return c;
}
export interface Report { sheet: Sheet; facts: [string, string][]; numbers: [string, string][]; chart?: { url: string; w: number; h: number; title: string }; frames?: { label: string; url: string }[]; ratio: number; notes: string[] }
/** The report as an A4 PDF: map, details, numbers, chart, maps over time and explanation. */
export async function report(r: Report): Promise<Uint8Array> {
  const { jsPDF } = await import('jspdf'), pdf = new jsPDF({ unit: 'mm', format: 'a4' }), M = 15, W = 180, map = drawSheet(r.sheet, 1800), mh = (W * map.height) / map.width, fit = Math.min(1, 165 / mh); let y = M;
  const safe = (t: string) => t.replace(/−/g, '-').replace(/Σ/g, 'sum of ').replace(/√/g, 'sqrt').replace(/[^\u0000-\u00ff]/g, ' '), room = (h: number) => { if (y + h > 282) { pdf.addPage(); y = M; } }, head = (t: string) => { room(16); y += 5; pdf.setFont('helvetica', 'bold').setFontSize(13); pdf.text(safe(t), M, y); y += 6; };
  const row = ([a, b]: [string, string]) => { pdf.setFontSize(9.5).setFont('helvetica', 'normal'); const l = pdf.splitTextToSize(safe(b), 115) as string[]; room(l.length * 4.4 + 2); pdf.setTextColor(92, 95, 102); pdf.text(safe(a), M, y); pdf.setTextColor(15, 15, 17); pdf.text(l, M + 62, y); y += l.length * 4.4 + 1.6; };
  pdf.addImage(map.toDataURL('image/jpeg', 0.9), 'JPEG', M + (W * (1 - fit)) / 2, y, W * fit, mh * fit); y += mh * fit + 3; head('Numbers'); r.numbers.forEach(row); head('Details'); r.facts.forEach(row);
  if (r.chart) { const h = Math.min(75, (W * r.chart.h) / r.chart.w); room(h + 18); head(r.chart.title); pdf.addImage(r.chart.url, 'PNG', M, y, W, h); y += h + 4; }
  if (r.frames?.length) { const cw = (W - 10) / 3, ch = Math.min(75, cw * r.ratio), iw = ch / r.ratio; head('Maps over time'); r.frames.forEach((f, i) => { const c = i % 3; if (!c) { if (i) y += ch + 8; room(ch + 8); } const X = M + c * (cw + 5); pdf.addImage(f.url, 'PNG', X, y, Math.min(cw, iw), ch); pdf.setFontSize(8.5).setFont('helvetica', 'normal'); pdf.text(safe(f.label), X, y + ch + 4); }); y += ch + 10; }
  head('How to read it'); pdf.setFont('helvetica', 'normal').setFontSize(9.5); for (const t of r.notes) { const l = pdf.splitTextToSize(safe(t), W) as string[]; room(l.length * 4.4 + 3); pdf.text(l, M, y); y += l.length * 4.4 + 2.4; }
  const n = pdf.getNumberOfPages(); for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.setFontSize(8).setTextColor(92, 95, 102); pdf.text(`FPro Tools, Satellite Monitor`, M, 291); pdf.text(`${i} / ${n}`, 195, 291, { align: 'right' }); } return new Uint8Array(pdf.output('arraybuffer'));
}
