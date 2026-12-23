// The CAD engine: FPro's side of the plan maker from the FYP project. It sends requests, gives every answer its sources, and keeps the promise that nothing leaves the device.
// Steps: site (from the map or a file) -> design (one document with every setting) -> plan -> edits -> files.
import standards from '../data/standards.json';
import type { Answer, Say, Source } from './types';
import type { Call } from './python';

export type Pt = [number, number];
export interface Site { name: string; ft: Pt[]; origin: Pt | null; lonlat: Pt[] | null; kanal: number; acres: number; perimeter_ft: number; tier: { name: string } & Record<string, unknown>; is_scheme: boolean; [k: string]: unknown }
/** Everything a user can set. Missing keys mean "use the engine's default". */
export interface Design { layout?: string; entrance?: string | Pt; mix?: Record<string, number>; sizes?: Record<string, Pt>; rules?: Record<string, unknown>; land?: Record<string, unknown>; road?: Record<string, unknown>; amen?: Record<string, unknown>; site_lines?: { kind: string; line: Pt[]; ft: number }[]; locks?: object; edits?: object[]; roads?: object[]; walk?: object; street?: Record<string, unknown>; shops?: Record<string, unknown>; fin?: Record<string, unknown>; name?: string }
interface Check { ok: boolean; name: string; value: string; limit: string }
interface Plot { n: number; b: string; s: number; a: number; w: number; d: number; p: number; t: string[]; g: Pt[]; locked?: number; edited?: number; noroad?: number }
export interface Plan { layout: string; name: string; kanal: number; plots_total: number; shops_total: number; saleable_pct: number; counts: Record<string, number>; site: Pt[][][]; entrance: Pt; roads: Record<string, Pt[][][]>; roadlabels: { l: string; p: Pt; r: number }[]; zones: { c: string; l: string; k: number; g: Pt[][][] }[]; plots: Plot[]; shops: { n: string; a: number; p: number; g: Pt[] }[]; area: { k: string; l: string; sqft: number; kanal: number; pct: number }[]; checks: Check[]; own: Check[]; passed: number; score: { total: number }; money: Record<string, unknown>; notes: string[]; edit_notes: unknown[]; walk: { score?: number }; street?: { walk: Pt[][][]; green: Pt[][]; tree: Pt[]; [k: string]: unknown }; review?: { score: number; items: { name: string; state: string; value: string; want: string; src: string }[] }; [k: string]: unknown }
export interface PlanFile { filename: string; mime: string; data: string }
export const FORMATS = ['dxf', 'pdf', 'schedule', 'png', 'geojson', 'kml', 'kmz', 'shp', 'csv', 'xlsx', 'finance', 'approval', 'brochure', 'report', 'location', 'mortgage'] as const;
export type Format = (typeof FORMATS)[number];

// ---------------------------------------------------------------- the line to the engine
let worker: Worker | null = null, own: Call | null = null, last = 0; const waiting = new Map<number, { ok: (v: { status: number; body: Record<string, unknown> }) => void; say: Say }>();
/** Tests give their own runner. */
export const useRunner = (c: Call | null) => { own = c; };
function post(q: object, say: Say) {
  if (own) return own(q);
  if (!worker) { worker = new Worker(new URL('./cad.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e) => { const { id, say: text, ...r } = e.data, w = waiting.get(id); if (!w) return; if (text) w.say(text); else { waiting.delete(id); w.ok(r); } }; worker.onerror = () => stopCad('The CAD engine stopped. Try again.'); }
  const id = ++last; return new Promise<{ status: number; body: Record<string, unknown> }>((ok) => { waiting.set(id, { ok, say }); worker!.postMessage({ id, q }); });
}
/** Ends the work in progress. The next request starts the engine again. */
export function stopCad(why = 'Stopped.') { worker?.terminate(); worker = null; for (const w of waiting.values()) w.ok({ status: 499, body: { error: why } }); waiting.clear(); }
/** One request to the engine, as its own documentation describes it (webapi.py). */
export async function cad<T = Record<string, unknown>>(op: string, q: object = {}, say: Say = () => {}): Promise<T> {
  const { status, body } = await post({ ...q, op, ai: false }, say); if (status === 200) return body as T;
  throw new Error(status === 404 ? 'The CAD engine is not installed in this copy of FPro. Run "npm run setup:cad" once.' : String(body.error || 'The CAD engine could not do this.'));
}

// ---------------------------------------------------------------- rules from the library
type Std = { id: string; document: string; clause: string; page: number; conflict?: string; value: { categories: { id: string; minKanal: number; maxKanal: number | null; open_space: { min: number | null }; graveyard: { min: number | null }; commercial: { max: number }; public_buildings: { min: number; max?: number; note?: string }; plot_size: string; internal_road_ft: number; major_road_ft: number | string }[] } };
export const BOOKS = { lda: 'lda-phs-2014-std-001', punjab: 'punjab-phs-2022-std-001' } as const;
export type Book = keyof typeof BOOKS;
const std = (b: Book) => (standards as unknown as Std[]).find((s) => s.id === BOOKS[b])!;
/** Limits for a scheme of this size, read from the library, in the engine's own words. */
export function limits(book: Book, kanal: number) {
  const s = std(book), c = s.value.categories.find((x) => !['farm', 'apartment'].includes(x.id) && kanal >= x.minKanal && (x.maxKanal === null || kanal < x.maxKanal))!, road = typeof c.major_road_ft === 'number' ? c.major_road_ft : Number(c.major_road_ft.match(kanal > 1000 ? /(\d+) \(above/ : /^(\d+)/)![1]), plot = c.plot_size.match(/Max (\d+) (kanal|marla)/);
  return { rules: { park: c.open_space.min ?? 0, graveyard: c.graveyard.min ?? 0, commercial: c.commercial.max, public_min: c.public_buildings.note ? 0 : c.public_buildings.min, public_max: c.public_buildings.max ?? null, major: road, internal: c.internal_road_ft, max_plot: plot ? Number(plot[1]) / (plot[2] === 'marla' ? 20 : 1) : null }, source: { kind: 'library', text: `${s.document}, clause ${s.clause}, p. ${s.page}` } as Source, conflict: s.conflict ?? '' };
}

// ---------------------------------------------------------------- steps
const text = (v: unknown): string => (typeof v === 'string' ? v : v && typeof v === 'object' ? String((v as { text?: string; note?: string; why?: string }).text ?? (v as { note?: string }).note ?? (v as { why?: string }).why ?? JSON.stringify(v)) : String(v));
/** The design with the limits of the chosen rule book. The engine starts from the LDA ones, and the user's own limits win. */
export const withRules = (site: Site, d: Design, book: Book): Design => (book === 'lda' ? d : { ...d, rules: { ...limits(book, site.kanal).rules, ...d.rules } });
/** Draws the plan. With `book: 'punjab'` the Punjab 2022 limits are used and checked in place of the LDA ones. */
export async function draw(site: Site, design: Design, book: Book = 'lda', say: Say = () => {}): Promise<{ plan: Plan; design: Design; answer: Answer }> {
  const lim = limits(book, site.kanal), d = withRules(site, design, book); say('Drawing the plan');
  const plan = await cad<Plan>('generate', { site, design: d }, say), checks = book === 'lda' ? plan.checks : plan.own, m = plan.fin as { profit?: number };
  const answer: Answer = {
    facts: [{ label: 'Residential plots', value: plan.plots_total }, { label: 'Commercial plots', value: plan.shops_total }, { label: 'Saleable land', value: plan.saleable_pct, unit: '%' }, ...plan.area.map((a) => ({ label: a.l, value: a.pct, unit: '%' })), ...checks.map((c) => ({ label: `Check: ${c.name}`, value: `${c.ok ? 'Meets' : 'Does not meet'} the limit: ${c.value}${c.limit ? ` (${c.limit})` : ''}` })), ...(typeof m.profit === 'number' ? [{ label: 'Profit after interest and fees, rough estimate', value: Math.round(m.profit / 1e6), unit: 'million Rs' }] : [])],
    inputs: [{ label: 'Site', value: site.name }, { label: 'Area', value: site.kanal, unit: 'kanal' }, { label: 'Layout', value: plan.name }, { label: 'Entrance', value: Array.isArray(d.entrance) ? 'Marked on the boundary' : d.entrance ?? 'south' }, { label: 'Rules', value: std(book).document }],
    method: 'Layout generator of the FYP project: roads first, then blocks, amenities and plots, with every area measured from the drawing', sources: [lim.source, { kind: 'typical', text: 'Prices, development costs, plot sizes and street details: typical value, verify for your project' }],
    notes: [...plan.notes, ...plan.edit_notes.map(text), ...(plan.review?.items ?? []).filter((r) => r.state !== 'good').map((r) => `Planner's review: ${r.name}: ${r.value} (aim: ${r.want}). ${r.src}.`), ...(lim.conflict ? [`The two rule books differ. ${lim.conflict}`] : []), ...(book === 'punjab' ? ['Only the limits of the land use table are checked for the Punjab 2022 rules.'] : [])],
  };
  return { plan, design: d, answer };
}
/** Reads a request in plain words, in English or Roman Urdu, and gives back the changed design. Nothing is drawn yet. */
export const ask = (words: string, design: Design, plan?: Plan) => cad<{ design: Design; edits: { say?: string; from?: string; to?: string; patch: object }[]; left: string; answer?: string }>('ask', { text: words, design, info: plan ? { kanal: plan.kanal, plots: plan.plots_total, area: Object.fromEntries(plan.area.map((a) => [a.k, a.pct])), checks: plan.checks, counts: plan.count, blocks: Object.fromEntries(((plan.blocks as { n: string; at: Pt }[] | undefined) ?? []).map((b) => [b.n, b.at])) } : {} });
export interface Try { m: Record<string, number>; v: { value: number; ok: boolean; misses: string[] }; key: string; design: Design; say?: string }
const better = (a: Try, b: Try) => (a.v.ok !== b.v.ok ? a.v.ok : a.v.misses.length !== b.v.misses.length ? a.v.misses.length < b.v.misses.length : a.v.value > b.v.value);
export const GOALS = ['profit', 'homes', 'balanced', 'green'] as const;
/** Tries other designs and keeps the best. A plan that meets every limit always beats one that does not, and the result is never worse than the start. */
export async function improve(site: Site, design: Design, book: Book, goal: (typeof GOALS)[number], tries = 8, say: Say = () => {}, stop?: AbortSignal): Promise<{ best: Try; tried: Try[] }> {
  const { goals: set } = await cad<{ goals: Record<string, { w: Record<string, number> }> }>('about'), goals = { w: set[goal].w, lda: book === 'lda' }, one = async (d: Design, words?: string) => ({ ...(await cad<Try>('generate', { site, design: withRules(site, d, book), goals, brief: true })), design: d, say: words });
  say('Measuring your design'); const tried: Try[] = [await one(design)], failed: { key: string; design: Design }[] = [];
  while (tried.length + failed.length <= tries) { const { tries: next } = await cad<{ tries: { design: Design; say: string; key: string }[] }>('suggest', { site, design, goals, history: tried, n: 2 + failed.length }), fresh = next.filter((t) => !failed.some((f) => f.key === t.key)); if (!fresh.length) break;
    for (const t of fresh.slice(0, 2)) { if (stop?.aborted) throw new Error('Stopped.'); if (tried.length + failed.length > tries) break; say(`Trying ${tried.length + failed.length} of ${tries}: ${t.say}`); try { tried.push(await one(t.design, t.say)); } catch { failed.push(t); } } }
  return { best: tried.reduce((a, b) => (better(b, a) ? b : a)), tried };
}
export async function makeFile(site: Site, design: Design, format: Format, info: object = {}, say: Say = () => {}): Promise<{ name: string; type: string; bytes: Uint8Array }> { const f = await cad<PlanFile>('export', { site, design, format, info }, say); return { name: f.filename, type: f.mime, bytes: Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0)) }; }
/** Opens KML, KMZ, GeoJSON or DXF as a site. A DXF without a place on earth gets one with `putAt`. */
export async function openSite(name: string, bytes: Uint8Array, more: { unit?: string; pick?: number } = {}): Promise<Site> { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return cad<Site>('site', { file: btoa(s), filename: name, ...more }); }
export const putAt = (site: Site, at: Pt, turn = 0) => cad<Site>('place', { site, at, turn });
