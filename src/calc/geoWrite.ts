// Writers for map files other software opens: GeoTIFF (longitude, latitude) and zipped shapefile. No DOM, so they run in tests.
import { zipSync, strToU8 } from 'fflate';
import type { Feature, LngLat } from './geo';
import type { Grid } from './landcover';

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** One-band or RGB GeoTIFF in EPSG:4326. Whole numbers are saved as bytes and can carry class colours, the rest as 32-bit decimals. */
export function writeGeoTiff(data: Uint8Array | Float32Array, g: Grid, { bands = 1, noData, colors }: { bands?: 1 | 3; noData?: number; colors?: { id: number; color: string }[] } = {}): Uint8Array {
  const float = data instanceof Float32Array, bytes = float ? 4 : 1, rowsPer = 64, strips = Math.ceil(g.h / rowsPer), rowBytes = g.w * bands * bytes;
  type Tag = [number, number, number[] | string]; // id, type (2 text, 3 short, 4 long, 12 double), values
  const tags: Tag[] = [
    [256, 4, [g.w]], [257, 4, [g.h]], [258, 3, Array(bands).fill(bytes * 8)], [259, 3, [1]], [262, 3, [colors ? 3 : bands === 3 ? 2 : 1]],
    [273, 4, Array.from({ length: strips }, (_, i) => i * rowsPer * rowBytes)], [277, 3, [bands]], [278, 4, [rowsPer]], [279, 4, Array.from({ length: strips }, (_, i) => (Math.min(g.h, (i + 1) * rowsPer) - i * rowsPer) * rowBytes)], [284, 3, [1]],
    ...(colors ? [[320, 3, [0, 1, 2].flatMap((ch) => Array.from({ length: 256 }, (_, i) => { const c = colors.find((k) => k.id === i); return c ? hex(c.color)[ch] * 257 : 0; }))] as Tag] : []),
    [339, 3, Array(bands).fill(float ? 3 : 1)],
    [33550, 12, [(g.box[2] - g.box[0]) / g.w, (g.box[3] - g.box[1]) / g.h, 0]], [33922, 12, [0, 0, 0, g.box[0], g.box[3], 0]],
    [34735, 3, [1, 1, 0, 3, 1024, 0, 1, 2, 1025, 0, 1, 1, 2048, 0, 1, 4326]], ...(noData === undefined ? [] : [[42113, 2, `${noData}\0`] as Tag]),
  ];
  const size: Record<number, number> = { 2: 1, 3: 2, 4: 4, 12: 8 }, long = (t: Tag) => t[2].length * size[t[1]];
  let extra = 8 + 2 + tags.length * 12 + 4; const where = tags.map((t) => { if (long(t) <= 4) return 0; extra += extra % 8 ? 8 - (extra % 8) : 0; const at = extra; extra += long(t); return at; });
  extra += extra % 8 ? 8 - (extra % 8) : 0;
  const out = new Uint8Array(extra + data.byteLength), v = new DataView(out.buffer);
  v.setUint16(0, 0x4949, true); v.setUint16(2, 42, true); v.setUint32(4, 8, true); v.setUint16(8, tags.length, true);
  tags.forEach((t, i) => {
    const o = 10 + i * 12; v.setUint16(o, t[0], true); v.setUint16(o + 2, t[1], true); v.setUint32(o + 4, t[2].length, true); if (where[i]) v.setUint32(o + 8, where[i], true);
    const at = where[i] || o + 8, put = (n: number, k: number) => (t[1] === 2 ? v.setUint8(at + k, n) : t[1] === 3 ? v.setUint16(at + k * 2, n, true) : t[1] === 4 ? v.setUint32(at + k * 4, t[0] === 273 ? n + extra : n, true) : v.setFloat64(at + k * 8, n, true));
    (typeof t[2] === 'string' ? [...t[2]].map((c) => c.charCodeAt(0)) : t[2]).forEach(put);
  });
  out.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), extra);
  return out;
}

const PRJ = 'GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]';
const KIND = { Point: [1, 'points'], LineString: [3, 'lines'], Polygon: [5, 'areas'] } as const;
const signed = (r: LngLat[]) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + (q[0] - p[0]) * (q[1] + p[1]); }, 0); // positive is clockwise

function dbf(feats: Feature[], keys: string[]): Uint8Array {
  const enc = new TextEncoder(), used = new Set<string>();
  const cols = keys.map((k) => {
    let n = k.replace(/[^A-Za-z0-9_]/g, '_').slice(0, 10); for (let i = 1; used.has(n); i++) n = `${n.slice(0, 8)}${i}`; used.add(n);
    const cells = feats.map((f) => { let b = enc.encode(String(k === 'name' ? f.name : f.props[k] ?? '')); if (b.length > 254) { let e = 254; while ((b[e] & 0xc0) === 0x80) e--; b = b.slice(0, e); } return b; });
    return { n, cells, len: Math.max(1, ...cells.map((c) => c.length)) };
  });
  const head = 33 + cols.length * 32, rec = 1 + cols.reduce((s, c) => s + c.len, 0), out = new Uint8Array(head + rec * feats.length + 1).fill(32), v = new DataView(out.buffer);
  out.fill(0, 0, head); out[0] = 3; out.set([126, 1, 1], 1); v.setUint32(4, feats.length, true); v.setUint16(8, head, true); v.setUint16(10, rec, true); out[head - 1] = 13; out[out.length - 1] = 26;
  let at = 1; cols.forEach((c, i) => { const o = 32 + i * 32; out.set(enc.encode(c.n), o); out[o + 11] = 67; out[o + 16] = c.len; c.cells.forEach((b, r) => out.set(b, head + r * rec + at)); at += c.len; });
  return out;
}
/** Points, lines and areas each get their own shapefile inside one zip. */
export function writeShapefile(feats: Feature[], name: string): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  for (const type of ['Point', 'LineString', 'Polygon'] as const) {
    const fs = feats.filter((f) => f.type === type); if (!fs.length) continue;
    const [code, word] = KIND[type], keys = ['name', ...new Set(fs.flatMap((f) => Object.keys(f.props)).filter((k) => k !== 'name'))].slice(0, 60);
    const parts = fs.map((f) => (type === 'Polygon' ? (f.coords as LngLat[][]).map((r, i) => { const c = (signed(r) > 0) === (i === 0) ? r : [...r].reverse(); return [...c, c[0]]; }) : [f.coords as LngLat[]]));
    const len = parts.map((p) => (type === 'Point' ? 20 : 44 + 4 * p.length + 16 * p.reduce((s, r) => s + r.length, 0))), total = 100 + len.reduce((s, l) => s + l + 8, 0);
    const shp = new DataView(new ArrayBuffer(total)), shx = new DataView(new ArrayBuffer(100 + 8 * fs.length)), all = [Infinity, Infinity, -Infinity, -Infinity];
    const box = (pts: LngLat[]) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of pts) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } b.forEach((x, i) => { all[i] = i < 2 ? Math.min(all[i], x) : Math.max(all[i], x); }); return b; };
    let o = 100;
    parts.forEach((p, i) => {
      shx.setInt32(100 + i * 8, o / 2); shx.setInt32(104 + i * 8, len[i] / 2); shp.setInt32(o, i + 1); shp.setInt32(o + 4, len[i] / 2); o += 8; shp.setInt32(o, code, true);
      const pts = p.flat(), b = box(pts); let at = o + 4;
      if (type !== 'Point') { b.forEach((x, k) => shp.setFloat64(at + k * 8, x, true)); shp.setInt32(at + 32, p.length, true); shp.setInt32(at + 36, pts.length, true); at += 40; let s = 0; for (const r of p) { shp.setInt32(at, s, true); s += r.length; at += 4; } }
      for (const q of pts) { shp.setFloat64(at, q[0], true); shp.setFloat64(at + 8, q[1], true); at += 16; }
      o += len[i];
    });
    for (const [d, n] of [[shp, total], [shx, 100 + 8 * fs.length]] as const) { d.setInt32(0, 9994); d.setInt32(24, n / 2); d.setInt32(28, 1000, true); d.setInt32(32, code, true); all.forEach((x, k) => d.setFloat64(36 + k * 8, x, true)); }
    const base = `${name}_${word}`; files[`${base}.shp`] = new Uint8Array(shp.buffer); files[`${base}.shx`] = new Uint8Array(shx.buffer); files[`${base}.dbf`] = dbf(fs, keys); files[`${base}.prj`] = strToU8(PRJ); files[`${base}.cpg`] = strToU8('UTF-8');
  }
  return zipSync(files);
}
