// Fixed lists for FPro GIS: background maps, everyday places and layer tools.
import type maplibregl from 'maplibre-gl';
const ESRI = (s: string) => `https://server.arcgisonline.com/ArcGIS/rest/services/${s}/MapServer/tile/{z}/{y}/{x}`, credit = 'Esri and its data partners';
export const BASES: { id: string; name: string; tiles: string[]; max: number; credit: string; dark?: boolean }[] = [
  { id: 'streets', name: 'Streets (OpenStreetMap)', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], max: 19, credit: '© OpenStreetMap contributors' },
  { id: 'imagery', name: 'Satellite imagery (Esri)', tiles: [ESRI('World_Imagery')], max: 18, credit: `Imagery: ${credit}`, dark: true },
  { id: 'hybrid', name: 'Satellite with place names (Esri)', tiles: [ESRI('World_Imagery'), ESRI('Reference/World_Boundaries_and_Places')], max: 18, credit: `Imagery and names: ${credit}`, dark: true },
  { id: 'esri', name: 'Streets (Esri)', tiles: [ESRI('World_Street_Map')], max: 18, credit: `Streets: ${credit}` },
  { id: 'topo', name: 'Topographic (Esri)', tiles: [ESRI('World_Topo_Map')], max: 18, credit: `Topographic: ${credit}` },
  { id: 'terrain', name: 'Terrain contours (OpenTopoMap)', tiles: ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png'], max: 17, credit: '© OpenStreetMap contributors, SRTM. Style © OpenTopoMap (CC BY-SA)' },
  { id: 'natgeo', name: 'National Geographic (Esri)', tiles: [ESRI('NatGeo_World_Map')], max: 16, credit: `National Geographic, ${credit}` },
  { id: 'none', name: 'No background', tiles: [], max: 0, credit: '' },
];
/** Swaps the background under every other layer. */
export function setBase(m: maplibregl.Map, id: string) {
  const b = BASES.find((x) => x.id === id) ?? BASES[0]; for (const i of [0, 1]) if (m.getLayer(`base-${i}`)) { m.removeLayer(`base-${i}`); m.removeSource(`base-${i}`); }
  const first = m.getStyle().layers.find((l) => l.id !== 'bg')?.id;
  b.tiles.forEach((t, i) => { m.addSource(`base-${i}`, { type: 'raster', tiles: [t], tileSize: 256, maxzoom: b.max, attribution: i ? undefined : b.credit }); m.addLayer({ id: `base-${i}`, type: 'raster', source: `base-${i}` }, first); });
}
export const COLORS = ['#f25c54', '#2f6fde', '#1a7842', '#8a5cd1', '#d08700', '#0f8b8d', '#5c5f66'], RAMP = ['#fde0dd', '#f9a9a4', '#f25c54', '#b8322c', '#6b1512'];
// Everyday places from giscraft's list, with the public facilities that planning standards ask about first.
export const PLACES: [string, string][] = [['Schools', 'amenity=school'], ['Colleges and universities', 'amenity=college|university'], ['Hospitals', 'amenity=hospital'], ['Clinics', 'amenity=clinic'], ['Doctors', 'amenity=doctors'], ['Dentists', 'amenity=dentist'], ['Pharmacies', 'amenity=pharmacy'], ['Mosques', 'amenity=place_of_worship'], ['Graveyards', 'landuse=cemetery'], ['Parks', 'leisure=park'], ['Playgrounds', 'leisure=playground'], ['Fuel stations', 'amenity=fuel'], ['Police', 'amenity=police'], ['Fire stations', 'amenity=fire_station'], ['Post offices', 'amenity=post_office'], ['Bus stops and stations', 'highway=bus_stop'], ['Railway stations', 'railway=station'], ['Banks', 'amenity=bank'], ['Cash machines', 'amenity=atm'], ['Markets', 'amenity=marketplace'], ['Supermarkets', 'shop=supermarket'], ['Bakeries', 'shop=bakery'], ['Restaurants', 'amenity=restaurant'], ['Cafes', 'amenity=cafe'], ['Libraries', 'amenity=library'], ['Museums', 'tourism=museum'], ['Cinemas', 'amenity=cinema'], ['Public toilets', 'amenity=toilets'], ['Drinking water', 'amenity=drinking_water'], ['Vets', 'amenity=veterinary']];
export type Op = 'buffer' | 'clip' | 'erase' | 'dissolve' | 'square' | 'hex' | 'nearest' | 'count' | 'middle' | 'hull' | 'pick' | 'circle';
export const OPS: { id: Op; name: string; hint: string; other?: string; num?: [string, string]; field?: string; free?: boolean }[] = [
  { id: 'buffer', name: 'Buffer', hint: 'Draws a zone around every feature, for example 500 m around schools.', num: ['Distance', 'm'] }, { id: 'clip', name: 'Clip', hint: 'Keeps only what lies inside another layer.', other: 'Cut to' }, { id: 'erase', name: 'Erase', hint: 'Removes what lies inside another layer.', other: 'Take away' }, { id: 'dissolve', name: 'Merge areas', hint: 'Joins areas into one, or one for each value of a field.', field: 'Keep apart by' },
  { id: 'nearest', name: 'Nearest', hint: 'Draws a line from each feature to the closest one in another layer, with the straight distance.', other: 'Closest in' }, { id: 'count', name: 'Count inside', hint: 'Counts the features of another layer inside each area.', other: 'Count these' }, { id: 'pick', name: 'Filter', hint: 'Makes a new layer from the features that pass a test.', field: 'Field' }, { id: 'middle', name: 'Middle points', hint: 'Turns areas and lines into points.' }, { id: 'hull', name: 'Outline', hint: 'Draws one shape around the whole layer.' },
  { id: 'square', name: 'Square grid', hint: 'Fills the map view with square cells.', num: ['Side of a cell', 'm'], free: true }, { id: 'hex', name: 'Hexagon grid', hint: 'Fills the map view with hexagons.', num: ['Width of a cell', 'm'], free: true }, { id: 'circle', name: 'Circle', hint: 'Draws a true circle around the centre of the map view.', num: ['Radius', 'm'], free: true },
];
