import { writeArrayBuffer } from 'geotiff';
import { describe, expect, it } from 'vitest';
import { toUTM } from '../calc/geo';
import { writeGeoTiff } from '../calc/geoWrite';
import { cellAt } from '../calc/raster';
import { openRaster } from './geoFiles';

const file = (b: ArrayBuffer | Uint8Array) => ({ name: 'a.tif', arrayBuffer: async () => (b instanceof Uint8Array ? b.slice().buffer : b) }) as unknown as File;
describe('opening a GeoTIFF as a raster', () => {
  it('reads longitude and latitude files as they are, with empty cells', async () => {
    const grid = { box: [74.3, 31.4, 74.4, 31.5] as [number, number, number, number], w: 4, h: 3 }, r = await openRaster(file(writeGeoTiff(Float32Array.from([1, 2, 3, 4, 5, -9999, 7, 8, 9, 10, 11, 12]), grid, { noData: -9999 })));
    expect([r.grid.w, r.grid.h]).toEqual([4, 3]); r.grid.box.forEach((v, i) => expect(v).toBeCloseTo(grid.box[i], 6)); expect(r.values[4]).toBe(5); expect(r.values[5]).toBeNaN();
  });
  it('moves a UTM file to its true place', async () => {
    const c = toUTM(74.35, 31.52, 43), n = 40, v = Float32Array.from({ length: n * n }, (_, i) => (i % n >= 20 ? 100 : 0) + (((i / n) | 0) >= 20 ? 10 : 0)), E = c.easting - 20 * 30, N = c.northing + 20 * 30;
    const r = await openRaster(file(await writeArrayBuffer(v as never, { width: n, height: n, GTModelTypeGeoKey: 1, GTRasterTypeGeoKey: 1, ProjectedCSTypeGeoKey: 32643, ModelPixelScale: [30, 30, 0], ModelTiepoint: [0, 0, 0, E, N, 0] } as never) as ArrayBuffer)), at = (x: number, y: number) => r.values[cellAt(r.grid, [x, y])];
    expect(at(74.353, 31.523)).toBe(100); expect(at(74.347, 31.523)).toBe(0); expect(at(74.353, 31.517)).toBe(110); expect(at(74.347, 31.517)).toBe(10);
  });
  it('says plainly when the file has no position or is not a GeoTIFF', async () => { await expect(openRaster(file(new Uint8Array([1, 2, 3])))).rejects.toThrow(/could not be read/); });
});
