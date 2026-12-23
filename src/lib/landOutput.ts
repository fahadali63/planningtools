// Turns grids into pictures, files and map sheets.
import type { Area } from '../components/LandMap';
import type { Feature, LngLat } from '../calc/geo';
import { LULC, type Grid } from '../calc/landcover';
import { writeShapefile } from '../calc/geoWrite';
import { leaveFile, type MapStyle } from './handoff';

/** 1 inside the boundary, 0 outside. Without a boundary every cell counts. */
export function maskOf(area: Area, g: Grid): Uint8Array {
  const n = g.w * g.h; if (!area.shape) return new Uint8Array(n).fill(1);
  const c = new OffscreenCanvas(g.w, g.h), x = c.getContext('2d')!, [w, s, e, no] = g.box;
  for (const f of area.shape) { x.beginPath(); for (const r of f.coords as LngLat[][]) { r.forEach((p, i) => { const X = ((p[0] - w) / (e - w)) * g.w, Y = ((no - p[1]) / (no - s)) * g.h; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }); x.closePath(); } x.fill('evenodd'); }
  const d = x.getImageData(0, 0, g.w, g.h).data; return Uint8Array.from({ length: n }, (_, i) => (d[i * 4 + 3] > 127 ? 1 : 0));
}
/** Pictures of only a few cells come out black on the map, so they are made larger without smoothing. */
export function enlarge(c: OffscreenCanvas): OffscreenCanvas { const k = Math.ceil(300 / Math.min(c.width, c.height)); if (k < 2 || Math.max(c.width, c.height) * k > 8000) return c; const b = new OffscreenCanvas(c.width * k, c.height * k), x = b.getContext('2d')!; x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, b.width, b.height); return b; }
export async function picture(g: Grid, color: (i: number) => [number, number, number, number]): Promise<string> {
  const c = new OffscreenCanvas(g.w, g.h), x = c.getContext('2d')!, im = x.createImageData(g.w, g.h);
  for (let i = 0; i < g.w * g.h; i++) im.data.set(color(i), i * 4);
  x.putImageData(im, 0, 0); return URL.createObjectURL(await enlarge(c).convertToBlob());
}
const RGB = LULC.map((k) => [1, 3, 5].map((i) => parseInt(k.color.slice(i, i + 2), 16)));
export const classPicture = (c: Uint8Array, g: Grid) => picture(g, (i) => (c[i] ? [RGB[c[i] - 1][0], RGB[c[i] - 1][1], RGB[c[i] - 1][2], 255] : [0, 0, 0, 0]));
export const classRows = () => LULC.map((k) => ({ val: k.id, label: k.name, color: k.color }));

export function save(name: string, data: Uint8Array | string, type: string) {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const zipOf = (f: Feature[], name: string) => new File([writeShapefile(f, name) as BlobPart], `${name}.zip`);
/** Opens the GeoTIFF Map Maker with these layers already loaded. */
export async function toMapMaker(rasters: { name: string; data: Uint8Array }[], vectors: { name: string; feats: Feature[] }[], style: MapStyle) {
  await leaveFile([...rasters.map((r) => new File([r.data as BlobPart], `${r.name}.tif`)), ...vectors.filter((v) => v.feats.length).map((v) => zipOf(v.feats, v.name))], style);
  location.href = '/map-maker/';
}
