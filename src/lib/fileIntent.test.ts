import { describe, expect, it } from 'vitest';
import { detectFile } from './fileIntent';
import { parseGeoJSON } from '../calc/geo';
import { TOOLS, toolById } from '../data/tools';
import { existsSync, readdirSync } from 'node:fs';

const ring = (x: number) => [[[x, 31.5], [x + 0.001, 31.5], [x + 0.001, 31.501], [x, 31.501], [x, 31.5]]];
const fc = (n: number) => JSON.stringify({ type: 'FeatureCollection', features: Array.from({ length: n }, (_, i) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: ring(74 + i * 0.01) } })) });
const geo = (n: number) => detectFile('a.geojson', fc(n), () => parseGeoJSON(fc(n)));

describe('dropped files', () => {
  it('reads one polygon as a site boundary with its area', () => {
    const r = geo(1);
    expect(r.ok && r.intent.best).toBe('gis-converter');
    expect(r.ok && r.intent.detail).toMatch(/Polygon boundary · 1 feature · 2\.\d acres/);
  });
  it('reads many polygons as parcels', () => { const r = geo(6); expect(r.ok && r.intent.best).toBe('parcel-checker'); });
  it('sends rasters and zipped shapefiles to the map maker', () => {
    for (const n of ['a.tif', 'b.TIFF', 'c.zip']) { const r = detectFile(n, '', () => []); expect(r.ok && r.intent.best).toBe('map-maker'); }
  });
  it('sends map packages to FPro GIS', () => { for (const n of ['a.gpx', 'b.gpkg', 'c.mbtiles', 'd.osm.pbf', 'e.topojson', 'f.asc']) { const r = detectFile(n, '', () => []); expect(r.ok && r.intent.best, n).toBe('fpro-gis'); } });
  it('explains files it cannot open', () => {
    const r = detectFile('plan.dwg', '', () => []);
    expect(!r.ok && r.reason).toContain('DXF');
    expect(detectFile('x.geojson', '', () => []).ok).toBe(false);
  });
  it('only names tools that exist', () => {
    for (const r of [geo(1), geo(6), detectFile('a.png', '', () => [])]) if (r.ok) for (const id of [r.intent.best, ...r.intent.also]) expect(toolById(id), id).toBeTruthy();
  });
});

describe('tool registry', () => {
  it('has a folder for every tool in the app, and a page for every map tool', () => {
    const folders = readdirSync('src/tools');
    expect(TOOLS.filter((t) => !t.href).map((t) => t.id).sort()).toEqual(folders.sort());
    for (const t of TOOLS.filter((x) => x.href)) expect(t.href === '/gis' ? existsSync('src/gis/Gis.tsx') : t.href === '/cad' ? existsSync('src/draft/Draft.tsx') : existsSync(`.${t.href}index.html`), t.id).toBe(true);
  });
});
