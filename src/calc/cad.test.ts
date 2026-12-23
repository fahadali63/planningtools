import { describe, expect, it } from 'vitest';
import { arc3, areaOf, change, corner, draw, dimValue, explode, extend, extent, inBox, isClosed, join, lengthOf, meet, middleOf, offset, pieces, plots, snap, split, trim, typed, within, type Ent, type P, type Shape, type SnapKind } from './cad';
import { aci, blank, fromMap, nearAci, readDxf, SYMBOLS, symbol, toMap, toSvg, triangles, writeDxf } from './cadFiles';

const path = (pts: P[], closed = false, bulge?: number[]): Shape => ({ t: 'path', pts, closed, bulge }), box = (w: number, h: number) => path([[0, 0], [w, 0], [w, h], [0, h]], true), circle = (x: number, y: number, r: number): Shape => ({ t: 'circle', c: [x, y], r }), e = (s: Shape, id = 'a', layer = '0'): Ent => ({ ...s, id, layer }), near = (a: P, b: P) => { expect(a[0]).toBeCloseTo(b[0], 6); expect(a[1]).toBeCloseTo(b[1], 6); };
const all = new Set<SnapKind>(['end', 'middle', 'centre', 'crossing', 'square', 'nearest']), pts = (s: Shape) => (s as { pts: P[] }).pts;

describe('FPro CAD shapes', () => {
  it('measures straight and curved shapes', () => {
    expect(areaOf(box(20, 10))).toBeCloseTo(200); expect(areaOf(circle(5, 5, 2))).toBeCloseTo(4 * Math.PI); expect(lengthOf(circle(0, 0, 3))).toBeCloseTo(6 * Math.PI);
    // A 10 by 4 slot: a rectangle with a half circle on each short side. Far from zero, like UTM metres.
    const o = 3500000, slot = path([[o, o], [o + 10, o], [o + 10, o + 4], [o, o + 4]], true, [0, 1, 0, 1]); expect(areaOf(slot)).toBeCloseTo(40 + 4 * Math.PI, 5); near(middleOf(slot), [o + 5, o + 2]); expect(within([o + 11.5, o + 2], slot)).toBe(true); expect(within([o + 12.5, o + 2], slot)).toBe(false);
  });
  it('draws an arc through three places, both ways round', () => { for (const m of [[0, 5], [0, -5], [3, 4], [-4, -3]] as P[]) { const a = arc3([-5, 0], m, [5, 0]); expect(lengthOf(a)).toBeCloseTo(5 * Math.PI, 6); expect(snap([a], m, 0.01, new Set(['nearest']))).toBeTruthy(); } expect(() => arc3([0, 0], [1, 1], [2, 2])).toThrow(); });
  it('finds crossings of lines and circles', () => { const [l] = pieces(path([[-10, 3], [10, 3]])), c = pieces(circle(0, 0, 5)); expect(c.flatMap((p) => meet(l, p)).map((p) => +p[0].toFixed(6)).sort((a, b) => a - b)).toEqual([-4, 4]); const d = pieces(circle(6, 0, 5)); const x = c.flatMap((p) => d.flatMap((q) => meet(p, q))); expect(x.length).toBe(2); x.forEach((p) => expect(Math.abs(p[1])).toBeCloseTo(4)); });
  it('snaps to ends, middles, centres, crossings and square to a line', () => {
    const s = [path([[0, 0], [10, 0]]), path([[5, -5], [5, 5]]), circle(20, 0, 4)]; expect(snap(s, [0.2, 0.1], 0.5, all)).toEqual({ p: [0, 0], kind: 'end' }); expect(snap(s, [5.1, 0.1], 0.5, all)!.kind).toBe('crossing'); expect(snap(s, [20.1, 0.1], 0.5, all)!.kind).toBe('centre'); near(snap([s[0]], [3.1, 0.1], 0.5, all, [3, 7])!.p, [3, 0]); expect(snap(s, [50, 50], 0.5, all)).toBeNull();
  });
  it('mirrors, turns and sizes without losing the arcs', () => { const slot = path([[0, 0], [10, 0], [10, 4], [0, 4]], true, [0, 1, 0, 1]), a = areaOf(slot); expect(areaOf(change(slot, { mirror: { a: [0, 0], b: [3, 7] } }))).toBeCloseTo(a); expect(areaOf(change(slot, { size: { c: [1, 1], by: 3 }, turn: { c: [2, 2], by: 1 } }))).toBeCloseTo(9 * a); });
});

describe('FPro CAD editing', () => {
  it('offsets inwards, outwards and round curves', () => {
    expect(areaOf(offset(box(20, 10), 1, [10, 5]))).toBeCloseTo(18 * 8); expect(areaOf(offset(box(20, 10), 1, [30, 5]))).toBeCloseTo(22 * 12); expect(areaOf(offset(path([[0, 0], [0, 10], [20, 10], [20, 0]], true), 1, [10, 5]))).toBeCloseTo(144);
    const slot = path([[0, 0], [10, 0], [10, 4], [0, 4]], true, [0, 1, 0, 1]); expect(areaOf(offset(slot, 1, [5, 20]))).toBeCloseTo(60 + 9 * Math.PI); expect(areaOf(offset(slot, 1, [5, 2]))).toBeCloseTo(20 + Math.PI); expect(() => offset(box(4, 4), 3, [2, 2])).toThrow(); expect(pts(offset(path([[0, 0], [10, 0], [10, 10]]), 2, [5, 5]))).toEqual([[0, 2], [8, 2], [8, 10]]);
  });
  it('trims a line, a circle and a polyline', () => {
    const cut = [path([[3, -5], [3, 5]]), path([[7, -5], [7, 5]])], r = trim(path([[0, 0], [10, 0]]), cut, [5, 0]); expect(r.length).toBe(2); near(pts(r[0])[1], [3, 0]); near(pts(r[1])[0], [7, 0]); expect(trim(path([[0, 0], [10, 0]]), cut, [1, 0]).length).toBe(1);
    const [half] = trim(circle(0, 0, 5), [path([[-10, 0], [10, 0]])], [0, 5]); expect(lengthOf(half)).toBeCloseTo(5 * Math.PI); expect(extent([half])![3]).toBeLessThan(0.01); const [open] = trim(box(10, 10), [path([[4, -1], [4, 11]])], [9, 0]); expect(isClosed(open)).toBe(false); expect(lengthOf(open)).toBeCloseTo(18); expect(() => trim(path([[0, 9], [1, 9]]), cut, [0, 9])).toThrow();
  });
  it('extends lines and arcs', () => { near(pts(extend(path([[0, 0], [5, 0]]), [path([[9, -5], [9, 5]]), path([[12, -5], [12, 5]])], [4, 0]))[1], [9, 0]); const a = extend(arc3([5, 0], [5 * Math.SQRT1_2, 5 * Math.SQRT1_2], [0, 5]), [path([[-9, 0], [-1, 0]])], [0, 5]); expect(lengthOf(a)).toBeCloseTo(5 * Math.PI); expect(() => extend(path([[0, 0], [5, 0]]), [path([[-9, 5], [-9, -5]])], [4, 0])).toThrow(); });
  it('rounds corners of lines and polylines', () => {
    const r = corner(e(path([[0, 0], [10, 0]]), 'a'), [2, 0], e(path([[10, 1], [10, 10]]), 'b'), [10, 8], 2); expect(r.drop).toEqual(['a', 'b']); near(pts(r.add[0])[1], [8, 0]); near(pts(r.add[1])[1], [10, 2]); expect(lengthOf(r.add[2])).toBeCloseTo(Math.PI);
    let b = e(box(10, 10)); for (const [p, q] of [[[5, 0], [10, 5]], [[10, 5], [5, 10]], [[5, 10], [0, 5]], [[0, 5], [5, 0]]] as [P, P][]) b = e(corner(b, p, b, q, 2).add[0]); expect(areaOf(b)).toBeCloseTo(100 - (16 - 4 * Math.PI)); expect(areaOf(corner(e(box(10, 10)), [5, 0], e(box(10, 10)), [10, 5], 2, true).add[0])).toBeCloseTo(98); expect(() => corner(e(path([[0, 0], [1, 0]]), 'a'), [0, 0], e(path([[0, 1], [1, 1]]), 'b'), [0, 1], 1)).toThrow();
  });
  it('splits, breaks apart and joins again', () => { expect(split(path([[0, 0], [10, 0]]), [4, 0]).map(lengthOf)).toEqual([4, 6]); const p = explode(box(6, 3)); expect(p.length).toBe(4); const [back] = join([p[2], p[0], p[3], p[1]], 0.01); expect(isClosed(back)).toBe(true); expect(areaOf(back)).toBeCloseTo(18); });
  it('divides a block into equal plots', () => { const p = plots(box(100, 60), 10, 2); expect(p.length).toBe(20); p.forEach((q) => expect(areaOf(path(q, true))).toBeCloseTo(300)); });
  it('selects by box, whole or touched', () => { const l = [e(box(2, 2), 'a'), e(path([[1, 1], [9, 9]]), 'b')]; expect(inBox(l, [-1, -1, 3, 3], false).map((x) => x.id)).toEqual(['a']); expect(inBox(l, [-1, -1, 3, 3], true).length).toBe(2); });
  it('reads typed places', () => { expect(typed('12, -5', undefined, [0, 0])).toEqual([12, -5]); expect(typed('@3,4', [1, 1], [0, 0])).toEqual([4, 5]); near(typed('10<90', [1, 1], [0, 0])!, [1, 11]); near(typed('5', [0, 0], [3, 4])!, [3, 4]); expect(typed('abc', [0, 0], [1, 1])).toBeNull(); });
  it('measures dimensions along, across and up', () => { const d = (way: 'along' | 'x' | 'y') => dimValue({ t: 'dim', a: [0, 0], b: [3, 4], at: [5, 5], h: 1, way }); expect([d('along'), d('x'), d('y')]).toEqual([5, 3, 4]); expect(draw({ t: 'dim', a: [0, 0], b: [12, 0], at: [0, 2], h: 0.5, way: 'x' }).texts[0].s).toBe('12.00'); });
});

describe('FPro CAD files', () => {
  const d = blank(); d.ents = [box(20, 10), path([[0, 0], [10, 0], [10, 4], [0, 4]], true, [0, 1, 0, 1]), path([[0, 0], [7, 7]]), arc3([5, 0], [0, 5], [-5, 0]), circle(3, 3, 2), { t: 'text', p: [1, 2], h: 0.5, s: 'Plot 12 مکان', rot: 0.3 } as Shape, { t: 'point', p: [9, 9] } as Shape, { t: 'hatch', pts: [[0, 0], [4, 0], [4, 4], [2, 1]], look: 'solid', gap: 1, rot: 0 } as Shape].map((s, i) => e(s, `x${i}`, i % 2 ? 'Plots' : 'Green'));
  it('writes a DXF that reads back the same', () => {
    const r = readDxf(writeDxf(d)); expect(r.known).toBe(true); expect(readDxf(writeDxf({ ...d, unit: 'ft' })).drawing.unit).toBe('ft'); expect(r.skipped).toEqual({}); const k = r.drawing; expect(k.layers.map((l) => l.name)).toEqual(d.layers.map((l) => l.name)); for (let i = 0; i < 5; i++) { expect(k.ents[i].layer).toBe(d.ents[i].layer); expect(lengthOf(k.ents[i])).toBeCloseTo(lengthOf(d.ents[i]), 5); expect(areaOf(k.ents[i])).toBeCloseTo(areaOf(d.ents[i]), 5); }
    const t = k.ents.find((x) => x.t === 'text'); expect(t && t.t === 'text' && t.s).toBe('Plot 12 مکان'); expect(k.ents.filter((x) => x.t === 'hatch').reduce((s, x) => s + areaOf(x), 0)).toBeCloseTo(areaOf(d.ents[7]));
  });
  it('reads blocks with size, turn and mirror, and AutoCAD units', () => {
    const f = (...x: (string | number)[]) => x.join('\n'), t = f(0, 'SECTION', 2, 'HEADER', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC', 0, 'SECTION', 2, 'BLOCKS', 0, 'BLOCK', 2, 'Plot', 10, 1, 20, 0, 0, 'LINE', 8, 0, 10, 1, 20, 0, 11, 3, 21, 0, 0, 'ENDBLK', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES', 0, 'INSERT', 8, 'A', 2, 'PLOT', 10, 100, 20, 50, 41, 2, 42, 2, 50, 90, 0, 'INSERT', 8, 'B', 2, 'PLOT', 10, 0, 20, 0, 41, -1, 42, 3, 0, 'LWPOLYLINE', 8, 'C', 70, 1, 10, 0, 20, 0, 42, 1, 10, 2, 20, 0, 42, 1, 0, 'MYSTERY', 8, 0, 0, 'ENDSEC', 0, 'EOF');
    const { drawing: q, skipped } = readDxf(t); expect(q.unit).toBe('mm'); expect(q.ents.map((x) => x.layer)).toEqual(['A', 'B', 'C']); near(pts(q.ents[0])[1], [100, 54]); near(pts(q.ents[1])[1], [-2, 0]); expect(areaOf(q.ents[2])).toBeCloseTo(Math.PI); expect(skipped).toEqual({ MYSTERY: 1 }); expect(() => readDxf('hello\nworld')).toThrow();
  });
  it('knows the AutoCAD colours', () => { expect(aci(1)).toBe('#ff0000'); expect([aci(10), aci(50), aci(90), aci(170), aci(11)]).toEqual(['#ff0000', '#ffff00', '#00ff00', '#0000ff', '#ff8080']); expect(nearAci('#0f0f11')).toBe(7); expect(nearAci('#fe0101')).toBe(1); });
  it('fills concave shapes completely', () => { const r: P[] = [[0, 0], [6, 0], [6, 6], [3, 2], [0, 6]]; expect(triangles(r).reduce((s, t) => s + areaOf(path([...t], true)), 0)).toBeCloseTo(areaOf(path(r, true))); });
  it('goes to the map and back within a millimetre', () => {
    const sq = { name: 'Plot', type: 'Polygon' as const, coords: [[[74.3, 31.5], [74.301, 31.5], [74.301, 31.501], [74.3, 31.501]]] as [number, number][][], props: {} }, k = fromMap([{ name: 'Plots', color: '#112233', feats: [sq] }]); expect(k.utm).toEqual({ zone: 43, south: false }); const [m] = toMap(k); (m.feats[0].coords as [number, number][][])[0].forEach((p, i) => { expect(p[0]).toBeCloseTo(sq.coords[0][i][0], 8); expect(p[1]).toBeCloseTo(sq.coords[0][i][1], 8); });
    const own = { ...blank('ft'), ents: [e(box(100, 100))] }; expect(() => toMap(own)).toThrow(); expect(toMap(own, [74.3, 31.5])[0].feats[0].type).toBe('Polygon');
  });
  it('makes a picture and has symbols in every unit', () => { expect(toSvg(d)).toContain('<text'); for (const s of SYMBOLS) { const a = extent(symbol(s.id, 'm'))!, b = extent(symbol(s.id, 'mm'))!; expect(b[2] - b[0]).toBeCloseTo((a[2] - a[0]) * 1000, 3); } });
});
