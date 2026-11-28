import { describe, it, expect } from 'vitest';
import { gumbel, linreg, mannKendall, cronbachAlpha, hazenWilliams, parseNumbers } from './stats2';
import { sunPosition, shadow } from './solar';
import { toUTM, fromUTM, polygonArea, parseKML, checkParcels, parseDXF, planarArea } from './geo';
import { computeIndex } from '../components/makeIndex';
import { subdivide } from '../tools/plot-subdivision';
import { parkingLayout } from '../tools/parking-layout';
import { parseKillas } from '../tools/muraba-grid';
import { allowedHeight } from '../tools/view-corridor';

describe('statistics', () => {
  it('Gumbel K for T=100 is about 3.14', () => {
    const g = gumbel([10, 20, 30, 40, 50], 100);
    expect(g.K).toBeCloseTo(3.137, 2);
  });
  it('linear regression recovers a line', () => {
    const r = linreg([1, 2, 3, 4], [3, 5, 7, 9]);
    expect(r.b).toBeCloseTo(2); expect(r.a).toBeCloseTo(1); expect(r.r2).toBeCloseTo(1);
  });
  it('Mann-Kendall detects a rising series', () => {
    expect(mannKendall([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).significant).toBe(true);
  });
  it('Cronbach alpha is 1 for identical items', () => {
    expect(cronbachAlpha([[1, 1], [2, 2], [3, 3], [5, 5]])).toBeCloseTo(1);
  });
  it('Hazen-Williams gives a plausible loss', () => {
    // 1 km of 150 mm pipe, 15 L/s, C 130 -> about 5.6 m (hand check)
    expect(hazenWilliams(1000, 0.015, 130, 0.15)).toBeCloseTo(5.59, 1);
  });
  it('parses pasted numbers', () => { expect(parseNumbers('2001, 50\n2002 60')).toEqual([[2001, 50], [2002, 60]]); });
});

describe('solar', () => {
  it('Lahore noon sun at the June solstice is about 82 degrees', () => {
    const p = sunPosition(31.52, 74.36, 2026, 6, 21, 12 * 60 + 10, 5);
    expect(p.altitude).toBeGreaterThan(81); expect(p.altitude).toBeLessThan(82.5);
  });
  it('Lahore noon sun at the December solstice is about 35 degrees and the shadow points north', () => {
    const p = sunPosition(31.52, 74.36, 2026, 12, 21, 12 * 60 + 5, 5);
    expect(p.altitude).toBeCloseTo(35, 0);
    const s = shadow(10, p.altitude, p.azimuth);
    expect(Math.abs(s.bearing - 0) < 10 || Math.abs(s.bearing - 360) < 10).toBe(true);
  });
});

describe('geo', () => {
  it('UTM round trip in Lahore (zone 43)', () => {
    const u = toUTM(74.3587, 31.5204);
    expect(u.zone).toBe(43);
    const g = fromUTM(u.easting, u.northing, 43);
    expect(g.lat).toBeCloseTo(31.5204, 6); expect(g.lon).toBeCloseTo(74.3587, 6);
  });
  it('a 0.001 degree square near the equator is about 12,364 sq m', () => {
    expect(polygonArea([[[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001]]])).toBeCloseTo(12364, -2);
  });
  it('reads a KML polygon', () => {
    const k = '<kml><Placemark><name>Site</name><Polygon><outerBoundaryIs><LinearRing><coordinates>74,31,0 74.001,31,0 74.001,31.001,0 74,31,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>';
    const f = parseKML(k);
    expect(f).toHaveLength(1); expect(f[0].name).toBe('Site'); expect(f[0].type).toBe('Polygon');
  });
  it('finds the landlocked middle parcel of a 3x3 grid', () => {
    const sq = (x: number, y: number) => ({ name: `${x}${y}`, type: 'Polygon' as const, props: {}, coords: [[[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]] as [number, number][][] });
    const polys = [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => sq(x * 0.001, y * 0.001)));
    // scale to small degrees so shared vertices match after snapping
    const fixed = polys.map((p) => ({ ...p, coords: [(p.coords[0]).map(([x, y]) => [x, y] as [number, number])] }));
    const grid = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => ({ name: `${i}${j}`, type: 'Polygon' as const, props: {}, coords: [[[i * 0.001, j * 0.001], [(i + 1) * 0.001, j * 0.001], [(i + 1) * 0.001, (j + 1) * 0.001], [i * 0.001, (j + 1) * 0.001]]] as [number, number][][] })));
    const r = checkParcels(grid);
    expect(r.filter((x) => x.landlocked).map((x) => x.name)).toEqual(['11']);
    expect(fixed.length).toBe(9);
  });
  it('reads a DXF LWPOLYLINE and measures it', () => {
    const dxf = ['0', 'SECTION', '2', 'ENTITIES', '0', 'LWPOLYLINE', '8', 'PARK', '70', '1', '10', '0', '20', '0', '10', '100', '20', '0', '10', '100', '20', '50', '10', '0', '20', '50', '0', 'ENDSEC', '0', 'EOF'].join('\n');
    const s = parseDXF(dxf);
    expect(s).toHaveLength(1); expect(s[0].layer).toBe('PARK'); expect(planarArea(s[0].pts)).toBe(5000);
  });
});

describe('design tools', () => {
  it('weighted index ranks the dominant item first', () => {
    const r = computeIndex([{ name: 'a', weight: '1', better: 'high' }, { name: 'b', weight: '1', better: 'low' }], [{ name: 'x', values: ['10', '1'] }, { name: 'y', values: ['0', '9'] }]);
    expect(r.order[0]).toBe(0); expect(r.scores[0]).toBeCloseTo(100); expect(r.scores[1]).toBeCloseTo(0);
  });
  it('subdivides a 600 x 400 ft block into 25 x 45 plots', () => {
    const s = subdivide(600, 400, 25, 45, 30, 40);
    expect(s.perRow).toBe(20); expect(s.plots).toBe(s.perRow * s.rows); expect(s.rows).toBeGreaterThan(0);
  });
  it('parking: 200 x 150 ft with 8 x 16 stalls and an 18 ft aisle', () => {
    const p = parkingLayout(200, 150, 8, 16, 18, 0);
    expect(p.perRow).toBe(25); expect(p.module).toBe(50); expect(p.stalls).toBe(150);
  });
  it('parses killa ranges', () => { expect(parseKillas('1-3, 25, 30')).toEqual([1, 2, 3, 25]); });
  it('view corridor height grows along the sight line', () => { expect(allowedHeight(5, 105, 100, 50)).toBe(55); });
});
