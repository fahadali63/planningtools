import { describe, expect, it } from 'vitest';
import { areaOf, extent, isClosed, type Ent, type P, type Shape } from '../calc/cad';
import { blank, newId } from '../calc/cadFiles';
import { areaText, byKey, picker, put, startOf, TOOLS, type Tool } from './tools';

const box: Shape = { t: 'path', pts: [[0, 0], [100, 0], [100, 60], [0, 60]], closed: true };
const start = (): Ent[] => [{ ...box, id: 'b', layer: 'Plots' }, { t: 'path', pts: [[-20, 30], [120, 30]], id: 'l', layer: 'Roads' }, { t: 'circle', c: [200, 0], r: 10, id: 'c', layer: '0' }];
const go = (id: string, p: P[], sel: string[] = [], v: Record<string, string> = {}, ents = start()) => { const t = TOOLS.find((x) => x.id === id) as Tool, get = (k: string) => v[k] ?? startOf(t.fields!.find((f) => f.key === k)!, 'm'); const d = { ...blank(), ents }, out = t.act({ p, n: (k) => Number(get(k)), t: get, sel: ents.filter((e) => sel.includes(e.id)), all: ents, unit: 'm', pick: picker(ents, 1) }); return { out, ...put(d, out, '0', newId) }; };

describe('FPro CAD tools', () => {
  it('gives every tool its own short name', () => { const k = TOOLS.map((t) => t.keys); expect(new Set(k).size).toBe(k.length); expect(byKey('rec')!.id).toBe('rect'); expect(byKey('Round corner')!.id).toBe('fillet'); });
  it('draws and keeps the layer of a changed shape', () => { const r = go('rect', [[0, 0], [5, 8]], [], {}, []); expect(areaOf(r.d.ents[0])).toBe(40); expect(r.d.ents[0].layer).toBe('0'); const m = go('move', [[0, 0], [10, 0]], ['b']); expect(m.d.ents.find((e) => e.layer === 'Plots' && e.t === 'path')).toMatchObject({ pts: [[10, 0], [110, 0], [110, 60], [10, 60]] }); expect(m.d.ents.length).toBe(3); });
  it('divides a clicked block into numbered plots', () => { const r = go('plots', [[50, 10]], [], { across: '5', rows: '2', first: '11' }); const t = r.d.ents.filter((e) => e.t === 'text'); expect(t.map((e) => e.t === 'text' && e.s)).toEqual(['11', '12', '13', '14', '15', '16', '17', '18', '19', '20']); expect(r.d.ents.filter((e) => isClosed(e) && e.layer === 'Plots').every((e) => Math.abs(areaOf(e) - 600) < 1e-6)).toBe(true); expect(r.d.ents.some((e) => e.id === 'b')).toBe(false); });
  it('chooses the direction of a dimension from where it is put', () => { const way = (at: P) => { const e = go('dim', [[0, 0], [30, 20], at]).d.ents.at(-1)!; return e.t === 'dim' && e.way; }; expect(way([15, 40])).toBe('x'); expect(way([50, 10])).toBe('y'); });
  it('labels areas in square metres and local units', () => { const r = go('label', [[50, 10]]); expect(r.d.ents.slice(-2).map((e) => e.t === 'text' && e.s)).toEqual(['6,000.00 sq m', '14.35 kanal']); expect(areaText(2250, 'ft')).toEqual({ main: '2,250.00 sq ft', local: '10.00 marla' }); });
  it('repeats, mirrors and rings', () => { expect(go('array', [], ['c'], { cols: '3', rows: '2' }).d.ents.length).toBe(8); expect(go('ring', [[0, 0]], ['c'], { count: '4' }).d.ents.length).toBe(6); expect(extent(go('mirror', [[0, 0], [0, 1]], ['c'], { keep: 'false' }).d.ents.filter((e) => e.t === 'circle'))![0]).toBeCloseTo(-210); });
  it('runs every tool that needs a click on a shape, and says so when there is none', () => { for (const id of ['offset', 'trim', 'extend', 'split', 'hatch', 'label', 'areaof', 'radius', 'plots']) expect(() => go(id, [[500, 500], [501, 501]])).toThrow(/shape/i); expect(go('trim', [[-10, 30]]).out.add!.length).toBe(1); expect(go('hatch', [[50, 10]]).d.ents.at(-1)!.t).toBe('hatch'); expect(go('areaof', [[50, 10]]).out.tell).toContain('6,000.00 sq m'); });
});
