import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { asks, cutLine, cutRing, tagsOf } from './osmTiles';

const road = { elements: [{ type: 'way', id: 1, tags: { highway: 'primary' }, geometry: [{ lat: 31.51, lon: 74.34 }, { lat: 31.52, lon: 74.35 }] }] }, box: [number, number, number, number] = [74.343, 31.51, 74.347, 31.514];
const tile = readFileSync('src/lib/fixtures/lahore.pbf');
/** A fake internet: `servers` answers for the two query servers. OpenFreeMap always works, with one real tile of Lahore. */
async function net(servers: (host: string, nth: number) => Response, tiles = true) {
  const asked: string[] = []; vi.stubGlobal('fetch', async (u: string) => { const h = new URL(u).host; asked.push(h); if (h !== 'tiles.openfreemap.org') return servers(h, asked.filter((x) => x === h).length); if (!tiles) throw new TypeError('Failed to fetch'); return u.endsWith('/planet') ? Response.json({ tiles: ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'] }) : new Response(new Uint8Array(tile)); });
  const { osm, OSM_LAYERS } = await import('./landData'); return { asked, get: (id = 'roads') => osm(OSM_LAYERS.find((l) => l.id === id)!, box, () => {}) };
}
beforeEach(() => { vi.resetModules(); vi.stubGlobal('setTimeout', (f: () => void) => queueMicrotask(f)); }); afterEach(() => vi.unstubAllGlobals());

it('uses the second server when the first refuses, and does not ask the first again', async () => {
  const { asked, get } = await net((h) => (h === 'overpass-api.de' ? new Response('', { status: 406 }) : Response.json(road)));
  expect(await get()).toHaveLength(1); expect(await get()).toHaveLength(1); expect(asked).toEqual(['overpass-api.de', 'overpass.private.coffee', 'overpass.private.coffee']);
});
it('asks the second server again when one of its machines sends an error page', async () => {
  const { asked, get } = await net((h, n) => { if (h === 'overpass-api.de') throw new TypeError('Failed to fetch'); return n < 3 ? new Response('<html>Error</html>') : Response.json(road); });
  expect(await get()).toHaveLength(1); expect(asked).toHaveLength(4);
});
it('reads the same map from OpenFreeMap when no server answers, and leaves the servers alone for a while', async () => {
  const { asked, get } = await net(() => { throw new TypeError('Failed to fetch'); });
  const roads = await get(); expect(roads.length).toBeGreaterThan(20); expect(roads.every((f) => f.props.highway && f.props.source === 'OpenFreeMap')).toBe(true); expect(roads.some((f) => f.props.oneway === 'yes')).toBe(true);
  const n = asked.filter((h) => h.includes('overpass')).length, b = await get('buildings'); expect(b.length).toBeGreaterThan(20); expect(b.every((f) => f.type === 'Polygon')).toBe(true); expect(asked.filter((h) => h.includes('overpass'))).toHaveLength(n);
  await expect(get('power')).rejects.toThrow(/no such data/);
});
it('says it plainly when nothing answers', async () => { const { get } = await net(() => { throw new TypeError('Failed to fetch'); }, false); await expect(get()).rejects.toThrow(/None of the three/); });
it('understands the queries and the tile names', () => {
  const big = asks(['way["highway"~"^(primary|trunk)$"]']); expect(big({ highway: 'primary' }, false)).toBe(true); expect(big({ highway: 'service' }, false)).toBe(false);
  const m = asks(['node["amenity"~"^(place_of_worship)$"]["religion"="muslim"]']); expect(m(tagsOf('poi', { class: 'place_of_worship', subclass: 'muslim' })!, true)).toBe(true); expect(m(tagsOf('poi', { class: 'place_of_worship', subclass: 'christian' })!, true)).toBe(false);
  expect(tagsOf('transportation', { class: 'minor', oneway: 1 })).toEqual({ highway: 'unclassified', oneway: 'yes' }); expect(tagsOf('transportation', { class: 'path', subclass: 'steps' })).toEqual({ highway: 'steps' });
});
it('cuts lines and areas at the side of a tile', () => {
  expect(cutLine([[-10, 5], [50, 5], [50, 120], [60, 120], [60, 50]], 100)).toEqual([[[0, 5], [50, 5], [50, 100]], [[60, 100], [60, 50]]]);
  expect(cutLine([[-5, -5], [-1, 200]], 100)).toEqual([]); expect(cutRing([[-50, 10], [50, 10], [50, 60], [-50, 60]], 100).map((p) => p.join()).sort()).toEqual(['0,10', '0,60', '50,10', '50,60']);
});
