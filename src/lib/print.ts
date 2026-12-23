// Paper sizes for wall maps and the PDF that puts one picture on a sheet.
export type Paper = 'A4' | 'A3' | 'A2' | 'A1' | 'A0';
/** Portrait, in millimetres (ISO 216). */
export const PAPERS: Record<Paper, [number, number]> = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], A0: [841, 1189] };
export const paperOptions = (Object.keys(PAPERS) as Paper[]).map((value) => ({ value, label: `${value}, ${PAPERS[value].join(' × ')} mm` }));
export interface Placed { W: number; H: number; x: number; y: number; w: number; h: number; dpi: number }
/** Turns the sheet to suit a picture of `w` × `h` pixels and centres it as large as it fits inside the margin. */
export function place(w: number, h: number, paper: Paper, margin = 10): Placed {
  const [a, b] = PAPERS[paper], [W, H] = w > h ? [b, a] : [a, b], k = Math.min((W - 2 * margin) / w, (H - 2 * margin) / h);
  return { W, H, x: (W - w * k) / 2, y: (H - h * k) / 2, w: w * k, h: h * k, dpi: 25.4 / k };
}
/** One picture (JPEG bytes) on one sheet of paper. */
export async function picturePdf(jpeg: Uint8Array, w: number, h: number, paper: Paper, margin = 10): Promise<Uint8Array> {
  const { jsPDF } = await import('jspdf'), p = place(w, h, paper, margin), pdf = new jsPDF({ orientation: p.W > p.H ? 'landscape' : 'portrait', unit: 'mm', format: [p.W, p.H] });
  pdf.addImage(jpeg, 'JPEG', p.x, p.y, p.w, p.h); return new Uint8Array(pdf.output('arraybuffer'));
}
/** A canvas as JPEG bytes. Browsers give nothing back when the picture is too large for the device. */
export async function jpegOf(c: HTMLCanvasElement | OffscreenCanvas): Promise<Uint8Array> {
  const b = c instanceof OffscreenCanvas ? await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 }) : await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
  if (!b) throw new Error('This device could not make a picture that large. Choose a smaller paper.'); return new Uint8Array(await b.arrayBuffer());
}
