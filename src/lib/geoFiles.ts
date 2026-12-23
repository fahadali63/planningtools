import shpjs from 'shpjs';
import { readGeoFile } from '../components/FileDrop';
import { parseGeoJSON, type Feature } from '../calc/geo';
/** Opens KML, KMZ, GeoJSON, CSV or a zipped shapefile. */
export async function openGeo(f: File): Promise<Feature[]> {
  const b = await f.arrayBuffer();
  if (!/\.zip$/i.test(f.name)) return readGeoFile(f.name, new TextDecoder().decode(b), new Uint8Array(b));
  const r = await shpjs(b), all = [r].flat() as { features: unknown[] }[];
  return parseGeoJSON(JSON.stringify({ type: 'FeatureCollection', features: all.flatMap((c) => c.features) }));
}
