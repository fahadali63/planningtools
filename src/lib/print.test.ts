import { describe, expect, it } from 'vitest';
import { PAPERS, picturePdf, place } from './print';

describe('sheets', () => {
  it('fits a wide picture on A0 landscape, centred', () => {
    const p = place(8000, 4000, 'A0'); expect([p.W, p.H]).toEqual([1189, 841]); expect(p.w).toBeCloseTo(1169); expect(p.h).toBeCloseTo(584.5); expect(p.x).toBeCloseTo(10); expect(p.y).toBeCloseTo(128.25); expect(p.dpi).toBeCloseTo(173.8, 1);
  });
  it('keeps a tall picture portrait and inside the margin', () => { const p = place(1000, 1400, 'A0'); expect(p.W).toBe(841); expect(p.y).toBeGreaterThanOrEqual(10); expect(p.x).toBeGreaterThanOrEqual(10); });
  it('has every A size half of the one before', () => { const l = Object.values(PAPERS); for (let i = 1; i < l.length; i++) expect(Math.abs(l[i][1] - 2 * l[i - 1][0])).toBeLessThanOrEqual(1); });
  it('writes a PDF page of true A0 size', async () => {
    const jpg = Uint8Array.from(atob('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z'), (c) => c.charCodeAt(0));
    const t = new TextDecoder('latin1').decode(await picturePdf(jpg, 2, 1, 'A0')), m = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(t)!; expect((+m[1] / 72) * 25.4).toBeCloseTo(1189, 0); expect((+m[2] / 72) * 25.4).toBeCloseTo(841, 0);
  });
});
