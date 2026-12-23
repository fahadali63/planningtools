// Well-known binary, the shape format inside a GeoPackage.
import type { Feature, LngLat } from '../calc/geo';
type Shape = Pick<Feature, 'type' | 'coords'>;
export function readWkb(b: Uint8Array, at = 0): Shape[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let o = at;
  const one = (): Shape[] => { const le = v.getUint8(o++) === 1, raw = v.getUint32(o, le); o += 4; const ew = raw & 0xe0000000, k = (raw & 0x1fffffff) % 1000, dim = Math.floor((raw & 0x1fffffff) / 1000), size = 2 + (dim === 1 || dim === 2 ? 1 : dim === 3 ? 2 : 0) + (ew & 0x80000000 ? 1 : 0) + (ew & 0x40000000 ? 1 : 0); if (ew & 0x20000000) o += 4;
    const n = () => { const x = v.getUint32(o, le); o += 4; if (x > b.length) throw new Error('A shape in this file is damaged.'); return x; }, p = (): LngLat => { const q: LngLat = [v.getFloat64(o, le), v.getFloat64(o + 8, le)]; o += 8 * size; return q; }, many = () => Array.from({ length: n() }, p), open = (r: LngLat[]) => { const l = r.length - 1; return l > 0 && r[0][0] === r[l][0] && r[0][1] === r[l][1] ? r.slice(0, -1) : r; };
    if (k === 1) { const q = p(); return q[0] === q[0] ? [{ type: 'Point', coords: [q] }] : []; } if (k === 2) return [{ type: 'LineString', coords: many() }]; if (k === 3) { const r = Array.from({ length: n() }, () => open(many())); return r.length ? [{ type: 'Polygon', coords: r }] : []; } if (k >= 4 && k <= 7) return Array.from({ length: n() }, one).flat(); throw new Error('This file has curved shapes, which FPro cannot read yet.'); };
  return one();
}
export function writeWkb(f: Shape): Uint8Array {
  const close = (r: LngLat[]) => [...r, r[0]], parts = f.type === 'Polygon' ? (f.coords as LngLat[][]).map(close) : [f.coords as LngLat[]], head = f.type === 'Point' ? 5 : f.type === 'LineString' ? 9 : 9, out = new DataView(new ArrayBuffer(head + (f.type === 'Polygon' ? 4 * parts.length : 0) + parts.reduce((s, p) => s + 16 * p.length, 0))); let o = 0; const u = (x: number) => { out.setUint32(o, x, true); o += 4; };
  out.setUint8(o++, 1); u(f.type === 'Point' ? 1 : f.type === 'LineString' ? 2 : 3); if (f.type === 'Polygon') u(parts.length); for (const p of parts) { if (f.type !== 'Point') u(p.length); for (const q of p) { out.setFloat64(o, q[0], true); out.setFloat64(o + 8, q[1], true); o += 16; } } return new Uint8Array(out.buffer);
}
