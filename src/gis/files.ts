// Opens and saves every file type of FPro GIS. All of it happens on the user's device.
import { unzipSync } from 'fflate';
import { bbox, toCSV, toGeoJSON, toKML, utmZone, type Feature } from '../calc/geo';
import { fromMap, readDxf, toMap, writeDxf } from '../calc/cadFiles';
import { extent } from '../calc/cad';
import { writeShapefile } from '../calc/geoWrite';
import type { Raster } from '../calc/raster';
import { openGeo, openRaster } from '../lib/geoFiles';
import type { Tiles } from '../lib/sqlite';

export interface Opened { layers?: { name: string; feats: Feature[] }[]; grids?: { name: string; raster: Raster }[]; tiles?: Tiles; note?: string }
export const ACCEPT = '.kml,.kmz,.geojson,.json,.topojson,.csv,.xlsx,.xls,.zip,.dxf,.gpx,.gpkg,.mbtiles,.pbf,.jpg,.jpeg,.asc,.tif,.tiff';
const base = (n: string) => n.replace(/(\.osm)?\.[^.]+$/, '');
export async function openAny(f: File, box: [number, number, number, number], say: (t: string) => void, stop?: AbortSignal): Promise<Opened> {
  const name = base(f.name), ext = f.name.toLowerCase().split('.').pop()!, one = (feats: Feature[], note?: string): Opened => ({ layers: [{ name, feats }], note }), bytes = async () => new Uint8Array(await f.arrayBuffer()), more = () => import('../lib/moreFiles');
  if (ext === 'tif' || ext === 'tiff') return { grids: [{ name, raster: await openRaster(f) }] }; if (ext === 'asc') return { grids: [{ name, raster: (await more()).parseAsc(await f.text()) }] }; if (ext === 'gpx') return one((await more()).parseGpx(await f.text())); if (ext === 'xlsx' || ext === 'xls') return one(await (await more()).readXlsx(await bytes()));
  if (ext === 'gpkg') { const l = await (await import('../lib/sqlite')).readGeoPackage(await bytes()); if (!l.length) throw new Error('This GeoPackage is empty.'); return { layers: l }; } if (ext === 'mbtiles') return { tiles: await (await import('../lib/sqlite')).openTiles(await bytes()) };
  if (ext === 'pbf') return { layers: await (await import('../lib/pbf')).readPbf(f, box, say, stop), note: 'Only the area you chose, or the map view, was read from the extract. Data © OpenStreetMap contributors, ODbL.' };
  if (ext === 'dxf') { const r = readDxf(new TextDecoder().decode(await bytes())), b = extent(r.drawing.ents); if (!b) throw new Error('This DXF has nothing in it that can be shown.'); const k = r.drawing.unit === 'm' ? 1 : r.drawing.unit === 'ft' ? 0.3048 : 0.001, m = b.map((x) => x * k); if (m[0] < 1e5 || m[2] > 9e5 || m[1] < 1.5e6 || m[3] > 5e6) throw new Error('This drawing has no place on the map. Open it in FPro CAD, or move it to UTM metres first.'); const zone = utmZone((box[0] + box[2]) / 2); return { layers: toMap({ ...r.drawing, utm: r.drawing.utm ?? { zone, south: false } }).filter((l) => l.feats.length), note: r.drawing.utm ? undefined : `The drawing is placed in UTM zone ${zone}N, the zone of the map view. If it lies in the wrong place, move the map near your site and open it again.` }; }
  if (ext === 'topojson' || ext === 'json') { let j: { type?: string } | null = null; try { j = JSON.parse(await f.text()); } catch { throw new Error('This file is damaged.'); } if (j?.type === 'Topology') return one((await more()).parseTopo(j as never)); return one(await openGeo(new File([await f.arrayBuffer()], `${name}.json`))); }
  if (ext === 'zip') { const b = await bytes(), names: string[] = []; unzipSync(b, { filter: (x) => { names.push(x.name); return false; } }); if (names.some((n) => /(^|\/)stops\.txt$/.test(n))) return { layers: (await more()).readGtfs(unzipSync(b, { filter: (x) => x.name.endsWith('.txt') })), note: 'Departures are for a normal Wednesday in the timetable.' }; } return one(await openGeo(f));
}
/** Photos become one layer of points. */
export async function openPhotos(files: File[]): Promise<Opened> { const { photoPlace } = await import('../lib/moreFiles'), feats: Feature[] = []; for (const f of files) { const p = photoPlace(new Uint8Array(await f.slice(0, 262144).arrayBuffer())); if (p) feats.push({ name: f.name, type: 'Point', coords: [p.at], props: { photo: f.name, ...(p.time ? { time: p.time } : {}), ...(p.facing !== undefined ? { facing_deg: p.facing } : {}), ...(p.height !== undefined ? { height_m: p.height } : {}) } }); } if (!feats.length) throw new Error('These photos have no position in them. Turn on location in the camera app. Photos sent over WhatsApp lose their position.'); return { layers: [{ name: 'Photos', feats }], note: feats.length < files.length ? `${files.length - feats.length} of ${files.length} photos have no position.` : undefined }; }

export const SAVE_AS = ['GeoJSON', 'KML', 'CSV', 'Excel', 'Shapefile', 'Shapefile in UTM metres', 'GeoPackage', 'GPX', 'DXF'] as const;
export async function saveAs(kind: (typeof SAVE_AS)[number], name: string, file: string, color: string, feats: Feature[]): Promise<{ file: string; data: string | Uint8Array; type: string }> {
  const more = () => import('../lib/moreFiles'), zip = 'application/zip'; switch (kind) {
    case 'GeoJSON': return { file: `${file}.geojson`, data: toGeoJSON(feats), type: 'application/geo+json' }; case 'KML': return { file: `${file}.kml`, data: toKML(feats, name), type: 'application/vnd.google-earth.kml+xml' }; case 'CSV': return { file: `${file}.csv`, data: toCSV(feats), type: 'text/csv' }; case 'Excel': return { file: `${file}.xlsx`, data: await (await more()).toXlsx(feats), type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
    case 'Shapefile': return { file: `${file}_shapefile.zip`, data: writeShapefile(feats, file), type: zip }; case 'Shapefile in UTM metres': { const b = bbox(feats); if (b[2] - b[0] > 6) throw new Error('This layer is wider than one UTM zone. Use the normal shapefile.'); const r = (await more()).toUtmShapefile(feats, file, writeShapefile); return { file: `${file}_UTM_${r.zone}.zip`, data: r.data, type: zip }; }
    case 'GeoPackage': return { file: `${file}.gpkg`, data: await (await import('../lib/sqlite')).writeGeoPackage([{ name, feats }]), type: 'application/geopackage+sqlite3' }; case 'GPX': return { file: `${file}.gpx`, data: (await more()).toGpx(feats, name), type: 'application/gpx+xml' }; case 'DXF': return { file: `${file}.dxf`, data: writeDxf(fromMap([{ name, color, feats }])), type: 'application/dxf' };
  } }
