// The one door to FPro's engines. A screen sends an action and gets the next project and an answer. It does no map or plan work itself.
//   run(project, { do: 'gis',  op: 'buffer', a: 'L1', params: { metres: 500 } })
//   run(project, { do: 'site', layer: 'L3', name: 'Phase 1' })
//   run(project, { do: 'plan', plan: 'P5', design: { layout: 'grid' } })
//   run(project, { do: 'ask',  plan: 'P5', words: 'parks 12% karo' })
import type { Feature, LngLat } from '../calc/geo';
import { bbox } from '../calc/geo';
import type { Box } from '../lib/landData';
import type { Site } from './cad';
import { ask, openSite, putAt, stopCad, draw, improve, makeFile, type GOALS, withRules, type Book, type Design, type Format, type Plan } from './cad';
import { keepClear, planLayers, siteFrom } from './bridge';
import { gis, op as gisOp, type Value } from './gis';
import { add, find, type PlanItem, type Project, type Step } from './project';
import type { Answer, Say } from './types';

export type Action =
  | { do: 'add'; name: string; feats: Feature[] }
  | { do: 'area'; name: string; layer?: string; box?: Box }
  | { do: 'gis'; op: string; a?: string; b?: string; params?: Record<string, Value> }
  | { do: 'site'; layer: string; name?: string; book?: Book; design?: Design }
  | { do: 'file'; name: string; bytes: Uint8Array; unit?: string; book?: Book; design?: Design }
  | { do: 'put'; plan: string; at: LngLat; turn?: number }
  | { do: 'copy'; plan: string; name: string }
  | { do: 'drop'; plan: string }
  | { do: 'clear'; plan: string; layer: string; kind: 'nala' | 'ht' | 'gas' | 'road'; ft: number }
  | { do: 'plan'; plan: string; design?: Design; book?: Book }
  | { do: 'ask'; plan: string; words: string; /** The last drawn plan, so that questions about it can be answered. */ seen?: Plan }
  | { do: 'improve'; plan: string; goal: (typeof GOALS)[number]; tries?: number }
  | { do: 'show'; plan: string };
export interface Done { project: Project; made: string[]; answer: Answer; plan?: Plan }
export interface How { say?: Say; stop?: AbortSignal; now?: () => Date }

const none = (facts: Answer['facts'], notes: string[] = []): Answer => ({ facts, inputs: [], method: '', sources: [], notes });
const planOf = (p: Project, id: string) => { const x = p.plans.find((q) => q.id === id); if (!x) throw new Error('This plan is no longer in the project.'); return x; };
const put = (p: Project, x: PlanItem): Project => ({ ...p, plans: p.plans.map((q) => (q.id === x.id ? x : q)) });
const layer = (p: Project, id: string | undefined, what: string) => { const l = id ? find(p, id) : undefined; if (!l) throw new Error(`Choose ${what}.`); return l; };
const shapes = (p: Project, id: string | undefined, what: string) => { const l = layer(p, id, what); if (!('feats' in l)) throw new Error('A raster cannot be used here. Choose a layer of shapes.'); return l; };

/** Does one action. `how.stop` ends it early; the project given in is never changed. */
export async function run(p: Project, a: Action, how: How = {}): Promise<Done> {
  if (how.stop?.aborted) throw new Error('Stopped.');
  const plan = ['site', 'file', 'put', 'plan', 'ask', 'improve', 'show', 'clear'].includes(a.do), end = () => stopCad(); if (plan) how.stop?.addEventListener('abort', end, { once: true });
  try { return await work(p, a, how); } finally { how.stop?.removeEventListener('abort', end); }
}
async function work(p: Project, a: Action, how: How): Promise<Done> {
  const say = how.say ?? (() => {}), step = (q: Project, engine: Step['engine'], op: string, params: Record<string, unknown>, from: string[], made: string[], w: Answer): Project => ({ ...q, next: q.next + 1, steps: [...q.steps, { id: `S${q.next}`, engine, op, params, from, made, at: (how.now?.() ?? new Date()).toISOString(), facts: w.facts, sources: w.sources, notes: w.notes }] });
  const start = (site: Site, from: string, notes: string[], used: string[], book: Book = 'lda', design: Design = {}): Done => {
    const id = `P${p.next}`, item: PlanItem = { id, name: site.name, site, design: { layout: 'spine', entrance: 'south', ...design }, book };
    const w: Answer = { facts: [{ label: 'Area', value: site.kanal, unit: 'kanal' }, { label: 'Area', value: site.acres, unit: 'acres' }, { label: 'Boundary', value: site.perimeter_ft, unit: 'ft' }, { label: 'Size group', value: site.tier.name }], inputs: [{ label: 'Site', value: from }], method: 'Local flat projection in feet from the south-west corner of the site', sources: [{ kind: 'formula', text: 'Standard formula: equirectangular projection, shoelace area. 1 kanal is 20 marla of 225 sq ft' }], notes: [...notes, 'The map tools and the plan use slightly different earth radii, so their areas differ by about 0.2%. A land survey decides.', ...(site.is_scheme ? [] : ['Under 100 kanal this is a land sub-division, not a housing scheme.'])] };
    return { project: step({ ...p, plans: [...p.plans, item], next: p.next + 1 }, 'cad', 'site', { name: site.name }, used, [id], w), made: [id], answer: w };
  };
  switch (a.do) {
    case 'add': { if (!a.feats.length) throw new Error('This file has no shapes.'); const r = add(p, { layers: [{ name: a.name, feats: a.feats }] }); return { project: r.project, made: r.ids, answer: none([{ label: 'Features', value: a.feats.length }]) }; }
    case 'area': { if (a.layer) { const l = shapes(p, a.layer, 'the area layer'), shape = l.feats.filter((f) => f.type === 'Polygon'); if (!shape.length) throw new Error('This layer has no areas.'); return { project: { ...p, area: { name: a.name || l.name, box: bbox(shape) as Box, shape } }, made: [], answer: none([]) }; } if (!a.box) throw new Error('Choose an area.'); return { project: { ...p, area: { name: a.name, box: a.box } }, made: [], answer: none([]) }; }
    case 'gis': {
      const o = gisOp(a.op); if (!o) throw new Error(`FPro GIS has no tool called "${a.op}".`); const ids = o.slots.flatMap((s) => (a[s.key] ? [a[s.key]!] : [])), get = (k: 'a' | 'b') => (o.slots.some((s) => s.key === k) && a[k] ? layer(p, a[k], 'a layer that is still in the project') : undefined);
      const w = await gis({ op: a.op, a: get('a'), b: get('b'), params: a.params, area: p.area ?? undefined, say, stop: how.stop }); if (how.stop?.aborted) throw new Error('Stopped.'); const r = add(p, w); return { project: step(r.project, 'gis', a.op, { ...a.params }, ids, r.ids, w), made: r.ids, answer: w };
    }
    case 'site': { const l = shapes(p, a.layer, 'the site layer'), { site, notes } = await siteFrom(a.name || l.name, l.feats); return start(site, l.name, notes, a.layer ? [a.layer] : [], a.book, a.design); }
    case 'file': { const site = await openSite(a.name, a.bytes, a.unit ? { unit: a.unit } : {}), name = a.name.replace(/\.[^.]+$/, ''); return start({ ...site, name }, a.name, [...((site.notes as unknown[] | undefined) ?? []).map(String), ...(site.origin ? [] : ['This drawing has no place on earth yet. Place it on the map to use it with FPro GIS.'])], [], a.book, a.design); }
    case 'put': { const x = planOf(p, a.plan), site = await putAt(x.site, a.at, a.turn ?? 0), w = none([{ label: 'Middle', value: `${a.at[1].toFixed(5)}, ${a.at[0].toFixed(5)}` }]); return { project: step(put(p, { ...x, site: { ...site, name: x.site.name } }), 'cad', 'put', { at: a.at, turn: a.turn ?? 0 }, [x.id], [], w), made: [], answer: w }; }
    case 'copy': { const x = planOf(p, a.plan), id = `P${p.next}`, w = none([]); return { project: step({ ...p, plans: [...p.plans, { ...structuredClone(x), id, name: a.name }], next: p.next + 1 }, 'cad', 'copy', { name: a.name }, [x.id], [id], w), made: [id], answer: w }; }
    case 'drop': { planOf(p, a.plan); return { project: { ...p, plans: p.plans.filter((q) => q.id !== a.plan) }, made: [], answer: none([]) }; }
    case 'clear': { const x = planOf(p, a.plan), l = shapes(p, a.layer, 'the line layer'), lines = keepClear(x.site, l.feats, a.kind, a.ft); if (!lines.length) throw new Error('None of these lines crosses the site.'); const w = none([{ label: 'Strips kept clear', value: lines.length }], ['The width is the one you entered. Confirm it with the agency that owns the line.']); return { project: step(put(p, { ...x, design: { ...x.design, site_lines: [...(x.design.site_lines ?? []), ...lines] } }), 'cad', 'clear', { kind: a.kind, ft: a.ft }, [a.layer, x.id], [], w), made: [], answer: w }; }
    case 'plan': { const x = planOf(p, a.plan), book = a.book ?? x.book, design = { ...x.design, ...a.design }, r = await draw(x.site, design, book, say); return { project: step(put(p, { ...x, design, book }), 'cad', 'plan', { design, book }, [x.id], [], r.answer), made: [], answer: r.answer, plan: r.plan }; }
    case 'ask': { const x = planOf(p, a.plan), r = await ask(a.words, x.design, a.seen), w = none([{ label: 'Changes understood', value: r.edits.length }], [...r.edits.flatMap((e) => (e.say ? [`${e.say}: ${e.from ? `${e.from} to ` : ''}${e.to || 'changed'}.`] : [])), ...(r.left ? [`Not understood: ${r.left}`] : []), ...(r.answer ? [r.answer] : [])]); return { project: r.edits.length ? step(put(p, { ...x, design: r.design }), 'cad', 'ask', { words: a.words }, [x.id], [], w) : p, made: [], answer: w }; }
    case 'improve': { const x = planOf(p, a.plan), { best, tried } = await improve(x.site, x.design, x.book, a.goal, a.tries, say, how.stop), first = tried[0], w: Answer = { facts: [{ label: 'Designs tried', value: tried.length }, { label: 'Score before', value: first.v.value }, { label: 'Score now', value: best.v.value }, { label: 'Plots before', value: first.m.plots }, { label: 'Plots now', value: best.m.plots }], inputs: [{ label: 'Goal', value: a.goal }], method: 'Guided search of the FYP project: first other street patterns and entrances, then small changes to the best ones', sources: [{ kind: 'typical', text: 'Goal weights and prices: typical value, verify for your project' }], notes: [best === first ? 'No design was better than yours.' : `Changed: ${best.say}.`, ...(best.v.misses.length ? [`Still not met: ${best.v.misses.join(', ')}.`] : [])] }; return { project: step(put(p, { ...x, design: best.design }), 'cad', 'improve', { goal: a.goal }, [x.id], [], w), made: [], answer: w }; }
    case 'show': { const x = planOf(p, a.plan), { plan, answer } = await draw(x.site, x.design, x.book, say), r = add(p, { layers: planLayers(x.site, plan, x.name) }); return { project: step(r.project, 'cad', 'show', {}, [x.id], r.ids, answer), made: r.ids, answer, plan }; }
  }
}
export const planFile = (p: Project, id: string, format: Format, info: object = {}, say?: Say) => { const x = planOf(p, id); return makeFile(x.site, withRules(x.site, x.design, x.book), format, info, say); };
export * from './types';
export { OPS } from './gis';
export { blank, History, open, remove, save, type Project } from './project';
