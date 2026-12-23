// A list of GIS steps that can be run again, for example on another town. A step takes its layers by name, or from an earlier step.
import { gis, op, type Request, type Value } from './gis';
import type { Answer, GridLayer, Layer } from './types';
export type Ref = { step: number } | { name: string };
export interface Step { op: string; a?: Ref; b?: Ref; params: Record<string, Value> }
export interface Steps { fpro: 'gis-steps'; steps: Step[] }
type Any = Layer | GridLayer;
export function readSteps(t: string): Step[] { let j: Steps; try { j = JSON.parse(t); } catch { throw new Error('This file is damaged.'); } if (j?.fpro !== 'gis-steps' || !Array.isArray(j.steps) || !j.steps.length) throw new Error('This is not a list of FPro GIS steps.'); j.steps.forEach((s, i) => { if (!op(s.op)) throw new Error(`Step ${i + 1} uses a tool this version does not have: "${s.op}".`); for (const r of [s.a, s.b]) if (r && 'step' in r && !(r.step >= 0 && r.step < i)) throw new Error(`Step ${i + 1} needs a step that does not come before it.`); }); return j.steps; }
/** Runs every step in order. `find` gives the layer with a name. */
export async function runSteps(steps: Step[], find: (name: string) => Any | undefined, area: Request['area'], done: (i: number, a: Answer) => void, say?: (t: string) => void, stop?: AbortSignal): Promise<void> {
  const made: (Any | undefined)[] = []; for (const [i, s] of steps.entries()) {
    const o = op(s.op)!, get = (r?: Ref): Any | undefined => { if (!r) return undefined; if ('step' in r) return made[r.step]; const l = find(r.name); if (!l) throw new Error(`Step ${i + 1}, ${o.name}, needs a layer called "${r.name}". Rename your layer, or open it first.`); return l; }; say?.(`Step ${i + 1} of ${steps.length}: ${o.name}`);
    let a: Answer; try { a = await gis({ op: s.op, a: get(s.a), b: get(s.b), params: s.params, area, say, stop }); } catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new Error(/^Step /.test((e as Error).message) ? (e as Error).message : `Step ${i + 1}, ${o.name}: ${(e as Error).message}`); } if (stop?.aborted) throw new DOMException('Stopped', 'AbortError');
    const l = a.layers?.[0], g = a.grids?.[0]; made[i] = l ? { id: `s${i}`, ...l } : g ? { id: `s${i}`, ...g } : undefined; done(i, a);
  } }
