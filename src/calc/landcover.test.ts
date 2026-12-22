import { describe, expect, it } from 'vitest';
import { fromArrayBuffer } from 'geotiff';
// @ts-ignore no type notes in this package
import shp from 'shpjs';
import { agreement, changeTable, classAreas, features, FEATURES, LULC, mgrsTile, pickSamples, predict, rowHectares, smooth, terrain, trainForest, BANDS, type Bands, type Grid } from './landcover';
import { writeGeoTiff, writeShapefile } from './geoWrite';
import { polygonArea, toCSV, toUTM, utmZone, type Feature } from './geo';
import { contourLines, makeGrid, readOsm } from '../lib/landData';

const g: Grid = { w: 40, h: 30, box: [74.2, 31.4, 74.24, 31.43] };
const buf = (u: Uint8Array) => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;

describe('land cover', () => {
  it('names the satellite tile of Lahore, Karachi and Islamabad', () => {
    const id = (lon: number, lat: number) => { const z = utmZone(lon), u = toUTM(lon, lat, z); return mgrsTile(lon, lat, u.easting, u.northing, z).id; };
    expect([id(74.25, 31.45), id(67.03, 24.88), id(73.05, 33.7)]).toEqual(['43RDQ', '42RUN', '43SCT']);
  });
  it('gives the same total area as the polygon formula', () => {
    const cells = rowHectares(g).reduce((a, b) => a + b, 0) * g.w, [w, s, e, n] = g.box;
    expect(cells / (polygonArea([[[w, s], [e, s], [e, n], [w, n]]]) / 10000)).toBeCloseTo(1, 2);
    const c = new Uint8Array(g.w * g.h).fill(1); expect(classAreas(c, g)[1]).toBeCloseTo(cells, 6);
  });
  it('learns two easy classes, repeats itself exactly, and scores them', () => {
    const n = g.w * g.h, label = Uint8Array.from({ length: n }, (_, i) => (i % g.w < 20 ? 1 : 2)), b = Object.fromEntries(BANDS.map((k) => [k, Float32Array.from({ length: n }, (_, i) => (label[i] === 1 ? 0.2 : k === 'B08' ? 0.4 : 0.05) + (i % 7) / 1000)])) as Bands;
    const f = features(b, g), s = pickSamples(label, () => true, g), y = Uint8Array.from(s.teach, (i) => label[i]);
    expect(f.length).toBe(n * FEATURES); expect(s.teach.filter((i) => s.check.includes(i)).length).toBe(0);
    const a = trainForest(f, s.teach, y, { trees: 9 }), again = trainForest(f, s.teach, y, { trees: 9 }), map = Uint8Array.from(label, (_, i) => predict(a, f, i));
    expect(agreement(label, map).kappa).toBeGreaterThan(0.95); expect(Array.from(map)).toEqual(Array.from(label, (_, i) => predict(again, f, i)));
  });
  it('kappa matches a worked example, and is zero for a constant guess', () => {
    const a = [...Array(45).fill(1), ...Array(15).fill(1), ...Array(25).fill(2), ...Array(15).fill(2)], b = [...Array(45).fill(1), ...Array(15).fill(2), ...Array(25).fill(1), ...Array(15).fill(2)];
    expect(agreement(a, b).overall).toBeCloseTo(0.6); expect(agreement(a, b).kappa).toBeCloseTo(0.1304, 3); expect(agreement([1, 2, 1, 2], [1, 1, 1, 1]).kappa).toBe(0);
  });
  it('clears single stray cells and counts change', () => {
    const a = new Uint8Array(g.w * g.h).fill(3); a[200] = 1; expect(smooth(a, g)[200]).toBe(3);
    const b = new Uint8Array(a.length).fill(1), t = changeTable(new Uint8Array(a.length).fill(3), b, g); expect(t[3][1]).toBeCloseTo(classAreas(b, g)[1], 6); expect(t[1][3]).toBe(0);
  });
  it('gets the slope of a 45 degree plane', () => {
    const cell = ((g.box[3] - g.box[1]) / g.h) * 111320, z = Float32Array.from({ length: g.w * g.h }, (_, i) => ((i / g.w) | 0) * cell); expect(terrain(z, g).slope[g.w * 10 + 10]).toBeCloseTo(45, 1);
  });
  it('draws contours where the height is reached, without the frame of the area', () => {
    const z = Float32Array.from({ length: g.w * g.h }, (_, i) => (i % g.w) + 0.5), c = contourLines(z, g, 10); expect(c.map((x) => x.props.elev_m)).toEqual([10, 20, 30]);
    for (const p of c[0].coords as [number, number][]) expect(p[0]).toBeCloseTo(74.21, 3);
  });
  it('limits the number of cells', () => { const x = makeGrid([74, 31, 74.8, 31.7], 10); expect(x.w * x.h).toBeLessThan(1_010_000); expect(x.metres).toBeGreaterThan(70); });
});

describe('map files', () => {
  it('writes a GeoTIFF that another reader places correctly', async () => {
    const d = Float32Array.from({ length: g.w * g.h }, (_, i) => i / 7), img = await (await fromArrayBuffer(buf(writeGeoTiff(d, g, { noData: -9999 })))).getImage();
    expect([img.getWidth(), img.getHeight(), img.getGDALNoData()]).toEqual([40, 30, -9999]); img.getBoundingBox().forEach((v: number, i: number) => expect(v).toBeCloseTo(g.box[i], 9));
    expect(img.getGeoKeys()!.GeographicTypeGeoKey).toBe(4326); expect(Array.from((await img.readRasters())[0] as Float32Array)).toEqual(Array.from(d));
  });
  it('writes class and colour images', async () => {
    const c = Uint8Array.from({ length: g.w * g.h }, (_, i) => i % 7), a = await (await fromArrayBuffer(buf(writeGeoTiff(c, g, { noData: 0, colors: LULC })))).getImage(); expect(Array.from((await a.readRasters())[0] as Uint8Array)).toEqual(Array.from(c));
    const rgb = Uint8Array.from({ length: g.w * g.h * 3 }, (_, i) => i % 251), b = await (await fromArrayBuffer(buf(writeGeoTiff(rgb, g, { bands: 3 })))).getImage(); expect(Array.from((await b.readRasters({ interleave: true })) as unknown as Uint8Array)).toEqual(Array.from(rgb));
  });
  it('writes shapefiles that another reader opens, with holes and Urdu names', async () => {
    const fs: Feature[] = [{ name: 'مسجد', type: 'Point', coords: [[74.2, 31.4]], props: { amenity: 'place_of_worship' } }, { name: 'A, B', type: 'LineString', coords: [[74.2, 31.4], [74.3, 31.5]], props: {} }, { name: 'Park', type: 'Polygon', coords: [[[0, 0], [4, 0], [4, 4], [0, 4]], [[1, 1], [2, 1], [2, 2], [1, 2]]], props: { a_long_property: 1, a_long_property_2: 2 } }];
    const out = (await shp(buf(writeShapefile(fs, 'x')))) as unknown as { fileName: string; features: { geometry: { type: string; coordinates: unknown[] }; properties: Record<string, string> }[] }[];
    const by = (n: string) => out.find((o) => o.fileName === `x_${n}`)!.features[0];
    expect(by('points').properties.name).toBe('مسجد'); expect(by('points').geometry.coordinates).toEqual([74.2, 31.4]); expect(by('lines').geometry.type).toBe('LineString');
    expect(by('areas').geometry.type).toBe('Polygon'); expect(by('areas').geometry.coordinates.length).toBe(2); expect(Object.keys(by('areas').properties).length).toBe(3);
    expect(toCSV(fs)).toContain('"A, B",LineString');
  });
});

it('reads OpenStreetMap answers: points, roads, closed areas and rings made of several lines', () => {
  const P = (...p: number[][]) => p.map(([lon, lat]) => ({ lon, lat }));
  const out = readOsm([
    { type: 'node', id: 1, lat: 31, lon: 74, tags: { amenity: 'school', name: 'City School' } },
    { type: 'way', id: 2, tags: { highway: 'primary' }, geometry: P([0, 0], [1, 0], [1, 1], [0, 0]) },
    { type: 'way', id: 3, tags: { building: 'yes' }, geometry: P([0, 0], [1, 0], [1, 1], [0, 0]) },
    { type: 'relation', id: 4, tags: { landuse: 'residential' }, members: [{ type: 'way', role: 'outer', geometry: P([0, 0], [4, 0], [4, 4]) }, { type: 'way', role: 'outer', geometry: P([0, 0], [0, 4], [4, 4]) }, { type: 'way', role: 'inner', geometry: P([1, 1], [2, 1], [2, 2], [1, 1]) }] },
  ], 'x');
  expect(out.map((f) => f.type)).toEqual(['Point', 'LineString', 'Polygon', 'Polygon']); expect(out[0].name).toBe('City School'); expect(out[3].coords.length).toBe(2);
});
