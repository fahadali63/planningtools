import shpjs from 'shpjs';
import { readGeoFile } from '../components/FileDrop';
import { fromUTM, parseGeoJSON, toUTM, type Feature } from '../calc/geo';
import { gridOver, middle, type Raster } from '../calc/raster';
/** Opens KML, KMZ, GeoJSON, CSV or a zipped shapefile. */
export async function openGeo(f: File): Promise<Feature[]> {
  const b = await f.arrayBuffer();
  if (!/\.zip$/i.test(f.name)) return readGeoFile(f.name, new TextDecoder().decode(b), new Uint8Array(b));
  const r = await shpjs(b), all = [r].flat() as { features: unknown[] }[];
  return parseGeoJSON(JSON.stringify({ type: 'FeatureCollection', features: all.flatMap((c) => c.features) }));
}

/** Reads the first band of a GeoTIFF as numbers, on a longitude and latitude grid of at most a million cells. */
export async function openRaster(f: File): Promise<Raster> {
  const { fromArrayBuffer } = await import('geotiff'); let im; try { im = await (await fromArrayBuffer(await f.arrayBuffer())).getImage(); } catch { throw new Error('This GeoTIFF could not be read. Save it again without special compression.'); }
  const k = im.getGeoKeys() as { ProjectedCSTypeGeoKey?: number } | null, code = k?.ProjectedCSTypeGeoKey ?? 4326, utm = code > 32600 && code <= 32660 ? code - 32600 : code > 32700 && code <= 32760 ? code - 32700 : 0, south = code > 32700 && !!utm;
  let b: number[]; try { b = im.getBoundingBox(); } catch { throw new Error('This picture has no place on earth. Open a GeoTIFF with a position.'); }
  if (!utm && code !== 4326 && code !== 3857) throw new Error(`This GeoTIFF uses the map system EPSG:${code}. Save it in WGS 84 (EPSG:4326) or UTM first.`);
  if (code === 4326 && (Math.abs(b[0]) > 360 || Math.abs(b[1]) > 90 || Math.abs(b[3]) > 90)) throw new Error('This GeoTIFF does not say which map system it uses. Save it in WGS 84 (EPSG:4326) or UTM first.');
  const R = 6378137, W = im.getWidth(), H = im.getHeight(), cut = Math.min(1, Math.sqrt(1e6 / (W * H))), w = Math.max(1, Math.round(W * cut)), h = Math.max(1, Math.round(H * cut)), none = im.getGDALNoData();
  const raw = (await im.readRasters({ samples: [0], width: w, height: h, interleave: true })) as unknown as ArrayLike<number>, clean = (v: number) => (v === none || !Number.isFinite(v) ? NaN : v);
  if (code === 4326) return { grid: { box: [b[0], b[1], b[2], b[3]], w, h }, values: Float32Array.from(raw, clean) };
  const back = (x: number, y: number): number[] => { if (!utm) return [(x / R) * (180 / Math.PI), (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * (180 / Math.PI)]; const p = fromUTM(x, y, utm, south); return [p.lon, p.lat]; };
  const on = (lon: number, lat: number): number[] => { if (!utm) return [(lon * Math.PI * R) / 180, R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))]; const p = toUTM(lon, lat, utm); return [p.easting, p.northing + (south && lat >= 0 ? 1e7 : !south && lat < 0 ? -1e7 : 0)]; };
  const c = [0, 0.5, 1].flatMap((t) => [[b[0] + t * (b[2] - b[0]), b[1]], [b[0] + t * (b[2] - b[0]), b[3]], [b[0], b[1] + t * (b[3] - b[1])], [b[2], b[1] + t * (b[3] - b[1])]]).map(([x, y]) => back(x, y)), xs = c.map((p) => p[0]), ys = c.map((p) => p[1]), box: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const cell = ((b[2] - b[0]) / w) * (utm ? 1 : Math.cos((((box[1] + box[3]) / 2) * Math.PI) / 180)), g = gridOver(box, cell);
  return { grid: g, values: Float32Array.from({ length: g.w * g.h }, (_, i) => { const [x, y] = on(...(middle(g, i) as [number, number])), q = Math.floor(((x - b[0]) / (b[2] - b[0])) * w), r = Math.floor(((b[3] - y) / (b[3] - b[1])) * h); return q < 0 || r < 0 || q >= w || r >= h ? NaN : clean(raw[r * w + q]); }) };
}
