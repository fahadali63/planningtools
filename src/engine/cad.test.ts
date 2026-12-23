// Runs the real CAD engine. It needs public/cad, made by `npm run setup:cad`; without it these tests are skipped.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { featureArea, type Feature, type LngLat } from '../calc/geo';
import { blank, planFile, run, type Project } from './index';
import { cad, limits, openSite, putAt, useRunner, type Plan } from './cad';
import { planLayers, toFeet, toMap } from './bridge';
import { startCad } from './python';

const dir = resolve('public/cad'), text = (b: Uint8Array) => new TextDecoder('latin1').decode(b);
const site: Feature = { name: 'Phase 1', type: 'Polygon', props: {}, coords: [[[74.3, 31.4], [74.3034, 31.4], [74.3034, 31.4028], [74.3, 31.4028]]] };
const nala: Feature = { name: 'Drain', type: 'LineString', props: {}, coords: [[74.299, 31.4014], [74.305, 31.4014]] };
describe.skipIf(!existsSync(`${dir}/engine.zip`))('CAD engine', () => {
  let p: Project, plan: Plan;
  beforeAll(async () => {
    useRunner(await startCad({ py: `${dir}/py/`, start: () => import(/* @vite-ignore */ pathToFileURL(`${dir}/py/pyodide.mjs`).href), read: async (f) => new Uint8Array(readFileSync(`${dir}/${f}`)) }));
    p = blank(); for (const f of [site, nala]) p = (await run(p, { do: 'add', name: f.name, feats: [f] })).project; p = (await run(p, { do: 'site', layer: 'L1', design: { layout: 'grid' } })).project; const r = await run(p, { do: 'plan', plan: 'P3' }); p = r.project; plan = r.plan!;
  }, 120000);
  const x = () => p.plans[0];
  it('uses the projection of the map, and its area within 0.3%', () => { expect(Math.abs(x().site.kanal / (featureArea(site) / 418.0636) - 1)).toBeLessThan(0.003); for (const q of x().site.ft) { const m = toMap(x().site, q); expect(Math.min(...(site.coords as LngLat[][])[0].map((c) => Math.hypot(c[0] - m[0], c[1] - m[1])))).toBeLessThan(1e-7); expect(toFeet(x().site, m)[1]).toBeCloseTo(q[1], 3); } });
  it('starts from the same LDA limits as the library', () => { const t = x().site.tier, l = limits('lda', x().site.kanal).rules; expect([t.open_space_min, t.graveyard_min, t.commercial_max, t.public_building_min, t.public_building_max, t.major_road_min_ft, t.internal_road_min_ft, t.max_plot_kanal]).toEqual([l.park, l.graveyard, l.commercial, l.public_min, l.public_max, l.major, l.internal, l.max_plot]); });
  it('agrees with the library for every size group', async () => { for (const k of [20, 60, 200, 400, 700, 1500]) { const s = Math.sqrt(k * 4500), t = (await cad<{ tier: Record<string, number> }>('about', { site: { name: 's', ft: [[0, 0], [s, 0], [s, s], [0, s]] } })).tier, l = limits('lda', k).rules; expect([k, t.open_space_min, t.graveyard_min, t.commercial_max, t.public_building_min, t.public_building_max, t.major_road_min_ft, t.internal_road_min_ft, t.max_plot_kanal]).toEqual([k, l.park, l.graveyard, l.commercial, l.public_min, l.public_max, l.major, l.internal, l.max_plot]); } }, 60000);
  it('draws a plan that comes back as map layers inside the site', async () => {
    const L = planLayers(x().site, plan), plots = L[0].feats; expect(plots).toHaveLength(plan.plots_total); const drawn = plots.reduce((s, f) => s + featureArea(f), 0) / 0.09290304, stated = plan.plots.reduce((s, q) => s + q.a, 0); expect(drawn / stated).toBeCloseTo(1, 2);
    const total = L.slice(0, 4).flatMap((l) => l.feats).reduce((s, f) => s + featureArea(f), 0); expect(total / featureArea(site)).toBeGreaterThan(0.9); expect(total / featureArea(site)).toBeLessThan(1.06); for (const f of plots) for (const q of (f.coords as LngLat[][])[0]) { expect(q[0]).toBeGreaterThan(74.29999); expect(q[0]).toBeLessThan(74.30341); }
  });
  it('gives the same plan every time', async () => { const again = await run(p, { do: 'plan', plan: 'P3' }); expect(again.plan).toEqual(plan); expect(again.answer.sources[0].text).toMatch(/Private Housing Schemes Rules 2014.*p\. 8/); }, 60000);
  it('keeps a drain from the map clear of plots', async () => { const q = await run(p, { do: 'clear', plan: 'P3', layer: 'L2', kind: 'nala', ft: 40 }), r = await run(q.project, { do: 'plan', plan: 'P3' }), y = toFeet(x().site, [74.301, 31.4014])[1]; expect(q.project.plans[0].design.site_lines).toHaveLength(1); for (const a of r.plan!.plots) for (const [, v] of a.g) expect(Math.abs(v - y)).toBeGreaterThan(39); expect(plan.plots.some((a) => a.g.some(([, v]) => Math.abs(v - y) < 39))).toBe(true); }, 60000);
  it('checks the Punjab 2022 limits when asked', async () => { const r = await run(p, { do: 'plan', plan: 'P3', book: 'punjab' }); expect(r.answer.sources[0].text).toMatch(/Punjab Private Housing Schemes Rules 2022/); expect(r.answer.facts.filter((f) => f.label.startsWith('Check')).length).toBeGreaterThan(6); }, 60000);
  it('understands a request in words', async () => { const r = await run(p, { do: 'ask', plan: 'P3', words: 'make parks 12%' }); expect(r.project.plans[0].design.land).toMatchObject({ park: 12 }); const n = await run(p, { do: 'ask', plan: 'P3', words: 'blah blah' }); expect(n.project).toBe(p); expect(n.answer.notes.join()).toMatch(/Not understood/); });
  it('reads a DXF back and puts it on the map', async () => { const f = await planFile(p, 'P3', 'dxf'); expect(f.name).toMatch(/\.dxf$/); expect(text(f.bytes)).toMatch(/ENTITIES/); const t = await cad<{ data: string }>('template', { site: x().site }), s = await openSite('site.dxf', Uint8Array.from(atob(t.data), (c) => c.charCodeAt(0))); expect(s.kanal).toBeCloseTo(x().site.kanal, 0); expect(s.origin).toBeNull(); expect((await putAt(s, [74.31, 31.41])).origin![0]).toBeCloseTo(74.31, 2); }, 60000);
  it('opens a DXF as a site, places it and copies a design', async () => {
    const t = await cad<{ data: string }>('template', { site: x().site }), a = await run(p, { do: 'file', name: 'My land.dxf', bytes: Uint8Array.from(atob(t.data), (c) => c.charCodeAt(0)), design: { layout: 'grid' } }), id = a.made[0], of = (q: Project) => q.plans.find((y) => y.id === id)!;
    expect(of(a.project).name).toBe('My land'); expect(a.answer.notes.join()).toMatch(/no place on earth/); await expect(run(a.project, { do: 'show', plan: id })).rejects.toThrow(/no place on the map/);
    const b = await run(a.project, { do: 'put', plan: id, at: [74.31, 31.41] }); expect(of(b.project).site.origin).toBeTruthy(); expect((await run(b.project, { do: 'show', plan: id })).made.length).toBeGreaterThan(4);
    const c = await run(b.project, { do: 'copy', plan: id, name: 'Two' }); expect(c.project.plans.map((q) => q.name).slice(-2)).toEqual(['My land', 'Two']); expect((await run(c.project, { do: 'drop', plan: id })).project.plans.some((q) => q.id === id)).toBe(false);
  }, 60000);
  it('says plainly when it cannot', async () => { await expect(run(p, { do: 'plan', plan: 'P3', design: { layout: 'star' } })).rejects.toThrow(/Unknown layout/); await expect(run(p, { do: 'clear', plan: 'P3', layer: 'L1', kind: 'nala', ft: 40 })).rejects.toThrow(/None of these lines/); });
});
