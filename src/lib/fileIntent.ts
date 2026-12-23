// Looks at a dropped file and says what it is and which tools can open it. Runs on this device.
import { featureArea, parseDXF, type Feature } from '../calc/geo';

export const WORKS_WITH = ['KML', 'KMZ', 'GeoJSON', 'CSV', 'DXF', 'Shapefile .zip', 'GeoTIFF', 'GPX', 'GeoPackage', 'MBTiles', 'OSM .pbf', 'TopoJSON', 'ASC', 'PNG', 'JPG', 'SVG'];

export interface FileIntent {
  ext: string;
  /** One line under the file name. */
  detail: string;
  title: string;
  best: string;
  also: string[];
}
export type FileResult = { ok: true; intent: FileIntent } | { ok: false; ext: string; reason: string };

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const extOf = (name: string) => (name.includes('.') ? name.toLowerCase().split('.').pop()! : '');

/** `read` turns the bytes into features; it is passed in so this file stays free of browser code. */
export function detectFile(name: string, text: string, read: () => Feature[]): FileResult {
  const ext = extOf(name);
  if (['kml', 'kmz', 'geojson', 'json', 'csv'].includes(ext)) {
    let feats: Feature[];
    try { feats = read(); } catch (e) { return { ok: false, ext, reason: (e as Error).message }; }
    if (!feats.length) return { ok: false, ext, reason: 'There are no points, lines or polygons in this file.' };
    const polys = feats.filter((f) => f.type === 'Polygon'), lines = feats.filter((f) => f.type === 'LineString');
    const acres = polys.reduce((s, f) => s + featureArea(f), 0) / 4046.8564224;
    if (polys.length) {
      const kind = polys.length === 1 ? 'Polygon boundary' : 'Polygons';
      const many = polys.length > 3;
      const also = ext === 'csv' ? [] : many ? ['gis-converter', 'site-data-pack', 'city-3d', 'map-maker', 'fpro-gis'] : ['site-data-pack', 'parcel-checker', 'city-3d', 'map-maker', 'fpro-gis', 'fpro-cad'];
      return { ok: true, intent: { ext, detail: `${kind} · ${plural(feats.length, 'feature')} · ${acres.toLocaleString('en', { maximumFractionDigits: 1 })} acres`,
        title: many ? 'These are parcels or footprints. These tools can open them:' : 'This is a site boundary. These tools can open it:', best: many && ext !== 'csv' ? 'parcel-checker' : 'gis-converter', also } };
    }
    return { ok: true, intent: { ext, detail: lines.length ? `Lines · ${plural(feats.length, 'feature')}` : `Points · ${plural(feats.length, 'feature')}`,
      title: lines.length ? 'These are lines, like roads or drains. These tools can open them:' : 'These are points on the ground. These tools can open them:', best: 'gis-converter', also: ext === 'csv' ? ['fpro-gis'] : ['map-maker', 'fpro-gis'] } };
  }
  if (ext === 'dxf') {
    const n = parseDXF(text).length;
    if (!n) return { ok: false, ext, reason: 'No shapes could be read. In AutoCAD, use Save As and pick an ASCII DXF.' };
    return { ok: true, intent: { ext, detail: `AutoCAD drawing · ${plural(n, 'shape')}`, title: 'This is a CAD drawing. These tools can open it:', best: 'fpro-cad', also: ['fpro-gis', 'dxf-area'] } };
  }
  if (['png', 'jpg', 'jpeg', 'svg'].includes(ext)) return { ok: true, intent: { ext, detail: 'Image', title: 'This is an image. These tools can use it:', best: 'map-layout', also: ext === 'svg' ? [] : ['map-slider'] } };
  const map = ({ gpx: 'Tracks and places from a GPS', gpkg: 'GeoPackage with map layers', mbtiles: 'Offline map tiles', pbf: 'OpenStreetMap extract', topojson: 'TopoJSON map layers', asc: 'Raster of numbers on a grid' } as Record<string, string>)[ext];
  if (map) return { ok: true, intent: { ext, detail: map, title: 'This is map data. This tool can open it:', best: 'fpro-gis', also: [] } };
  if (['tif', 'tiff'].includes(ext)) return { ok: true, intent: { ext, detail: 'Raster image with map coordinates', title: 'This is a GeoTIFF. These tools can open it:', best: 'map-maker', also: ['fpro-gis'] } };
  if (ext === 'zip') return { ok: true, intent: { ext, detail: 'Zipped file, opened as a shapefile', title: 'This looks like a zipped shapefile. These tools can open it:', best: 'map-maker', also: ['fpro-gis'] } };
  return { ok: false, ext, reason: ext === 'dwg' ? 'DWG is a closed format. In AutoCAD, use Save As and pick DXF.' : ext === 'pdf' ? 'FPro cannot measure a PDF. Export the boundary as KML, GeoJSON or DXF instead.' : 'FPro has no tool that opens this type of file yet.' };
}
