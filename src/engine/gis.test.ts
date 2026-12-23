import { describe, expect, it } from 'vitest';
import type { Feature } from '../calc/geo';
import { blank, History, open, OPS, run, save, type Project } from './index';
import { gis } from './gis';
import { limits } from './cad';

const sq = (x: number, y: number, s: number, name: string, props: Feature['props'] = {}): Feature => ({ name, type: 'Polygon', coords: [[[x, y], [x + s, y], [x + s, y + s], [x, y + s]]], props });
const pt = (x: number, y: number, v: number): Feature => ({ name: `P${v}`, type: 'Point', coords: [[x, y]], props: { v } });
const ln = (p: [number, number][]): Feature => ({ name: 'road', type: 'LineString', coords: p, props: {} });
const areas = { id: 'A', name: 'Wards', feats: [sq(74, 31, 0.01, 'W1', { pop: 100, code: 'w1' }), sq(74.01, 31, 0.01, 'W2', { pop: 300, code: 'w2' })] };
const points = { id: 'B', name: 'Wells', feats: [pt(74.002, 31.002, 10), pt(74.012, 31.005, 20), pt(74.015, 31.008, 30)] };
const roads = { id: 'C', name: 'Roads', feats: [ln([[74, 31.005], [74.01, 31.005], [74.02, 31.005]]), ln([[74.01, 31.005], [74.01, 31.01]])] };
const g = { w: 20, h: 10, box: [74, 31, 74.02, 31.01] as [number, number, number, number] };
const hill = { id: 'D', name: 'Heights', unit: 'm', raster: { grid: g, values: Float32Array.from({ length: 200 }, (_, i) => 200 + Math.abs((i % 20) - 10) * 3 + (9 - ((i / 20) | 0))) } };
const area = { name: 'Town', box: g.box, shape: [sq(74, 31, 0.01, 'x')] };
const many = { id: 'M', name: 'Samples', feats: Array.from({ length: 36 }, (_, i) => pt(74 + (i % 6) * 0.002, 31 + ((i / 6) | 0) * 0.002, i % 6 < 2 ? 10 + (i % 3) : 1 + (i % 2))) };
/** One working call for every tool that needs no internet. */
const calls: Record<string, Parameters<typeof gis>[0]> = {
  buffer: { op: 'buffer', a: points, params: { metres: 100 } }, dissolve: { op: 'dissolve', a: areas }, simplify: { op: 'simplify', a: areas }, reshape: { op: 'reshape', a: areas }, middle: { op: 'middle', a: areas }, hull: { op: 'hull', a: points }, along: { op: 'along', a: roads }, scatter: { op: 'scatter', a: areas }, square: { op: 'square', area, params: { metres: 200 } }, hex: { op: 'hex', area, params: { metres: 200 } }, circle: { op: 'circle', params: { at: '74.005, 31.005' } }, wkt: { op: 'wkt', params: { text: 'POINT(74 31)' } },
  clip: { op: 'clip', a: roads, b: areas }, erase: { op: 'erase', a: areas, b: { ...areas, feats: [areas.feats[0]] } }, overlay: { op: 'overlay', a: areas, b: { ...areas, feats: [sq(74.005, 31, 0.01, 'flood')] } }, near: { op: 'near', a: points, b: roads }, count: { op: 'count', a: areas, b: points }, place: { op: 'place', a: areas, b: points },
  pick: { op: 'pick', a: areas, params: { field: 'pop', test: 'above', value: 200 } }, calc: { op: 'calc', a: areas, params: { name: 'half', formula: '[pop]/2' } }, measure: { op: 'measure', a: areas }, joinplace: { op: 'joinplace', a: points, b: areas }, jointable: { op: 'jointable', a: areas, b: { id: 'T', name: 'Table', feats: [{ ...points.feats[0], props: { c: 'W1', homes: 7 } }] }, params: { field: 'code', key: 'c' } },
  route: { op: 'route', a: roads, params: { from: '74, 31.005', to: '74.01, 31.01' } }, reach: { op: 'reach', a: roads, b: points, params: { metres: 400 } },
  rcalc: { op: 'rcalc', a: hill, params: { formula: 'a * 3.28' } }, classes: { op: 'classes', a: hill, params: { limits: '210, 220' } }, rclip: { op: 'rclip', a: hill, b: { ...areas, feats: [areas.feats[0]] } }, zonal: { op: 'zonal', a: hill, b: areas }, sample: { op: 'sample', a: hill, b: points }, areas: { op: 'areas', a: { ...hill, raster: { grid: g, values: hill.raster.values.map((v) => +(v > 215)) } } }, idw: { op: 'idw', a: points, area, params: { field: 'v' } }, density: { op: 'density', a: points, area },
  slope: { op: 'slope', a: hill }, aspect: { op: 'aspect', a: hill }, shade: { op: 'shade', a: hill }, contours: { op: 'contours', a: hill }, streams: { op: 'streams', a: hill, params: { hectares: 20 } }, gather: { op: 'gather', a: hill }, basin: { op: 'basin', a: hill, params: { at: '74.0105, 31.0005' } }, view: { op: 'view', a: hill, params: { at: '74.005, 31.005' } },
  ellipse: { op: 'ellipse', params: { at: '74.01, 31.005', a: 200, b: 100 } }, voronoi: { op: 'voronoi', a: points, area }, smallbox: { op: 'smallbox', a: areas }, split: { op: 'split', a: roads }, check: { op: 'check', a: areas }, matrix: { op: 'matrix', a: points, b: areas },
  trip: { op: 'trip', a: roads, params: { from: '74, 31.005', to: '74.01, 31.01', mode: 'car' } }, within: { op: 'within', a: roads, b: points, params: { minutes: '2, 5' } }, summary: { op: 'summary', a: areas, params: { by: 'code', field: 'pop' } }, groups: { op: 'groups', a: points, params: { n: 2 } },
  hot: { op: 'hot', a: many, params: { field: 'v', metres: 300 } }, krige: { op: 'krige', a: many, area, params: { field: 'v', cell: 100 } }, classarea: { op: 'classarea', a: { ...hill, raster: { grid: g, values: hill.raster.values.map((v) => (v > 210 ? 2 : 1)) } }, b: areas },
  profile: { op: 'profile', a: hill, b: roads }, sight: { op: 'sight', a: hill, params: { from: '74.001, 31.005', to: '74.018, 31.005' } },
};
describe('GIS engine', () => {
  it('has a working example of every offline tool', () => { expect(Object.keys(calls).sort()).toEqual(OPS.filter((o) => o.group !== 'Get data').map((o) => o.id).sort()); expect(new Set(OPS.map((o) => o.id)).size).toBe(OPS.length); });
  it.each(Object.entries(calls))('%s gives a result with its method', async (_, q) => { const r = await gis(q); expect((r.layers?.[0].feats.length ?? 0) + (r.grids?.length ?? 0)).toBeGreaterThan(0); expect(r.method).toBeTruthy(); expect(r.sources[0].text).toMatch(/^Standard formula/); expect(r.facts.length).toBeGreaterThan(0); for (const f of [...r.facts, ...r.inputs]) expect(String(f.value)).not.toMatch(/NaN|undefined|Infinity/); });
  it('gets the numbers right', async () => { expect((await gis(calls.count)).layers![0].feats.map((f) => f.props.count)).toEqual([1, 2]); expect((await gis(calls.jointable)).facts[0].value).toBe('1 of 2'); expect((await gis({ ...calls.sample, b: { ...points, feats: [pt(74.0025, 31.0025, 1)] } })).layers![0].feats[0].props.value).toBe(226); });
  it('explains what is wrong', async () => {
    await expect(gis({ op: 'zzz' })).rejects.toThrow(/no tool/); await expect(gis({ op: 'buffer' })).rejects.toThrow(/Choose: Layer/); await expect(gis({ op: 'slope', a: areas })).rejects.toThrow(/must be a raster/); await expect(gis({ op: 'square' })).rejects.toThrow(/Choose an area/); await expect(gis({ op: 'buffer', a: points, params: { metres: 'x' } })).rejects.toThrow(/Enter a number/);
    await expect(gis({ op: 'pick', a: areas, params: { field: 'nope', value: 1 } })).rejects.toThrow(/no field/); await expect(gis({ op: 'circle' })).rejects.toThrow(/Mark a place/); await expect(gis({ op: 'clip', a: points, b: { ...areas, feats: [sq(80, 20, 0.1, 'far')] } })).rejects.toThrow(/empty/); await expect(gis({ op: 'place', a: areas, b: points, params: { how: 'left' } })).rejects.toThrow(/not a choice/);
  });
});
describe('classes', () => {
  it('answers with the area of each class, not an average of class numbers', async () => {
    const raster = { grid: { box: [74.3, 31.4, 74.31, 31.41] as [number, number, number, number], w: 4, h: 1 }, values: Float32Array.from([1, 2, 30, NaN]) }, r = await gis({ op: 'classes', a: { id: 'g', name: 'Depth', unit: 'm', raster }, params: { limits: '10' } }), f = r.facts;
    expect(f.map((x) => x.label)).toEqual(['Area with data', 'Class 1, 66.7%', 'Class 2, 33.3%']); expect(Number(f[1].value)).toBeCloseTo(2 * Number(f[2].value), 1);
  });
});
describe('project', () => {
  const start = async () => { let p: Project = blank('Test'); p = (await run(p, { do: 'add', name: 'Wards', feats: areas.feats })).project; return (await run(p, { do: 'add', name: 'Wells', feats: points.feats })).project; };
  it('records each step and what it used', async () => { const p = await start(), r = await run(p, { do: 'gis', op: 'count', a: 'L1', b: 'L2' }); expect(r.made).toEqual(['L3']); expect(p.layers).toHaveLength(2); expect(r.project.steps[0]).toMatchObject({ engine: 'gis', op: 'count', from: ['L1', 'L2'], made: ['L3'] }); expect(new Set([...r.project.layers.map((l) => l.id), ...r.project.steps.map((s) => s.id.replace('S', 'L'))]).size).toBe(4); });
  it('saves and opens again without a change', async () => { let p = await start(); p = (await run(p, { do: 'area', name: 'Town', layer: 'L1' })).project; p = (await run(p, { do: 'gis', op: 'density', a: 'L2' })).project; expect(p.grids).toHaveLength(1); const q = open(save(p)); expect(q).toEqual(p); });
  it('refuses a damaged file', () => { expect(() => open(new Uint8Array([1, 2, 3]))).toThrow(/not an FPro project/); });
  it('undoes and redoes', async () => { const p = await start(), h = new History(p); h.set((await run(p, { do: 'gis', op: 'hull', a: 'L2' })).project); expect(h.now.layers).toHaveLength(3); h.undo(); expect(h.now).toBe(p); h.redo(); expect(h.now.layers).toHaveLength(3); expect(h.redo()).toBe(false); });
  it('leaves the project alone when a step fails', async () => { const p = await start(), copy = structuredClone(p); await expect(run(p, { do: 'gis', op: 'count', a: 'L1', b: 'L9' })).rejects.toThrow(/still in the project/); expect(p).toEqual(copy); });
});
describe('scheme limits from the library', () => {
  it('reads the right row for each size', () => { expect(limits('lda', 60).rules).toMatchObject({ park: 5, graveyard: 0, commercial: 3, major: 40, max_plot: 2 }); expect(limits('lda', 700).rules.major).toBe(120); expect(limits('lda', 1500).rules.major).toBe(150); expect(limits('punjab', 60).rules).toMatchObject({ graveyard: 2, commercial: 5, max_plot: 1 }); expect(limits('punjab', 20).rules.max_plot).toBe(0.5); expect(limits('lda', 400).source.text).toMatch(/clause Rule 10\(1\)\(a\).*p\. 8/); });
});
