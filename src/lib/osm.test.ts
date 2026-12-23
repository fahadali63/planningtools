import { afterEach, expect, it, vi } from 'vitest';
import { OSM_LAYERS, osm } from './landData';

afterEach(() => vi.unstubAllGlobals());
it('uses the second server when the first refuses, and does not ask the first again', async () => {
  const road = { elements: [{ type: 'way', id: 1, tags: { highway: 'primary' }, geometry: [{ lat: 31.51, lon: 74.34 }, { lat: 31.52, lon: 74.35 }] }] }, asked: string[] = [];
  vi.stubGlobal('fetch', async (u: string) => { asked.push(new URL(u).host); return u.includes('overpass-api.de') ? new Response('', { status: 406 }) : Response.json(road); });
  const get = () => osm(OSM_LAYERS[0], [74.33, 31.5, 74.36, 31.53], () => {});
  expect(await get()).toHaveLength(1); expect(await get()).toHaveLength(1); expect(asked).toEqual(['overpass-api.de', 'overpass.private.coffee', 'overpass.private.coffee']);
  vi.stubGlobal('fetch', async () => new Response('<html>', { status: 200 })); await expect(get()).rejects.toThrow(/refused this app, and its backup is not working/);
});
