// Provinces, divisions, districts and tehsils for FPro GIS. The files are part of the app, so they work offline.
import type { Feature, LngLat } from '../calc/geo';
import { bbox } from '../calc/geo';
import { dissolve, inRings } from '../calc/gisOps';
import type { Level } from '../calc/indicators';
import type { Box } from '../lib/landData';

interface Raw { n: string; p: LngLat[][][]; /** Place of the unit above in its list. */ u?: number; v?: string; c?: string }
export interface Unit { id: string; name: string; level: Level; shape: Feature[]; box: Box; province: string; division: string; district: string; /** Name in the 2023 census table, when the district is still the same one. */ census?: string }
export const LEVELS: { id: Level; name: string; many: string }[] = [{ id: 'province', name: 'Province', many: 'provinces' }, { id: 'division', name: 'Division', many: 'divisions' }, { id: 'district', name: 'District', many: 'districts' }, { id: 'tehsil', name: 'Tehsil', many: 'tehsils' }];
const kept = new Map<string, Promise<Unit[]>>();
const get = async (f: string) => { const r = await fetch(`/boundaries/${f}.json`); if (!r.ok) throw new Error('The boundaries could not be opened.'); return (await r.json()) as Raw[]; };
const shapes = (r: Raw, props: Feature['props']): Feature[] => r.p.map((p) => ({ name: r.n, type: 'Polygon', coords: p, props }));
const once = (k: Level, f: () => Promise<Unit[]>) => { let p = kept.get(k); if (!p) { p = f(); p.catch(() => kept.delete(k)); kept.set(k, p); } return p; };
const sort = (u: Unit[]) => u.sort((a, b) => a.name.localeCompare(b.name));

export function units(level: Level): Promise<Unit[]> {
  return once(level, async () => {
    if (level === 'province') return sort((await get('provinces')).map((r) => { const shape = shapes(r, { province: r.n }); return { id: `p:${r.n}`, name: r.n, level, shape, box: bbox(shape) as Box, province: r.n, division: '', district: '' }; }));
    const P = await get('provinces'), D = await get('districts');
    if (level === 'district') return sort(D.map((r) => { const province = P[r.u!].n, division = r.v ?? '', shape = shapes(r, { district: r.n, division, province }); return { id: `d:${province}:${r.n}`, name: r.n, level, shape, box: bbox(shape) as Box, province, division, district: r.n, census: r.c }; }));
    if (level === 'division') { const g = new Map<string, Unit[]>(); for (const d of await units('district')) if (d.division) { const k = `${d.province}|${d.division}`; g.set(k, [...(g.get(k) ?? []), d]); } return sort([...g].map(([k, list]) => { const [province, division] = k.split('|'), shape = dissolve(list.flatMap((d) => d.shape)).map((f) => ({ ...f, name: division, props: { division, province } })); return { id: `v:${k}`, name: division, level, shape, box: bbox(shape) as Box, province, division, district: '' }; })); }
    return sort((await get('tehsils')).map((r, i) => { const d = D[r.u!], province = P[d.u!].n, shape = shapes(r, { tehsil: r.n, district: d.n, division: d.v ?? '', province }); return { id: `t:${i}`, name: r.n, level, shape, box: bbox(shape) as Box, province, division: d.v ?? '', district: d.n }; }));
  });
}
export const holds = (u: Unit, p: LngLat) => p[0] >= u.box[0] && p[0] <= u.box[2] && p[1] >= u.box[1] && p[1] <= u.box[3] && u.shape.some((f) => inRings(p, f.coords as LngLat[][]));
export const SOURCE = 'Boundaries: geoBoundaries 4.0 (Runfola et al. 2020). Provinces and districts 2019, public domain. Tehsils 2017, Pathways Data and Pakistan Bureau of Statistics, ODbL 1.0';
