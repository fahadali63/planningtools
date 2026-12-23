import { expect, it } from 'vitest';
import { CAD_TOOLS, GIS_OPENS, GIS_TOOLS } from './workspaces';
import { OPS } from '../engine/gis';
import { TOOLS } from '../draft/tools';
import { ACCEPT } from '../gis/files';
it('the website states what the workspaces really have', () => {
  expect(GIS_TOOLS).toBe(OPS.length);
  expect(CAD_TOOLS).toBe(TOOLS.length);
  const word: Record<string, string> = { KML: '.kml', KMZ: '.kmz', GeoJSON: '.geojson', TopoJSON: '.topojson', CSV: '.csv', Excel: '.xlsx', 'Shapefile .zip': '.zip', DXF: '.dxf', GPX: '.gpx', GeoPackage: '.gpkg', MBTiles: '.mbtiles', 'OSM .pbf': '.pbf', GeoTIFF: '.tif', ASC: '.asc', 'photos with a location': '.jpg' };
  for (const x of GIS_OPENS) expect(ACCEPT.split(','), x).toContain(word[x]);
});
