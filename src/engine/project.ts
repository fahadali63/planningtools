// An FPro project: the map layers, rasters and plans of one job, and the list of steps that made them. It is one file on the user's device (.fpro, a zip).
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { Grid } from '../calc/landcover';
import type { Design, Site } from './cad';
import type { Fact, GridLayer, Layer, Source } from './types';

export interface PlanItem { id: string; name: string; site: Site; design: Design; book: 'lda' | 'punjab' }
export interface Step { id: string; engine: 'gis' | 'cad'; op: string; params: Record<string, unknown>; /** Layers it read. */ from: string[]; /** Layers it made. */ made: string[]; at: string; facts: Fact[]; sources: Source[]; notes: string[] }
export interface Project { version: 1; name: string; area: { name: string; box: Grid['box']; shape?: Layer['feats'] } | null; layers: Layer[]; grids: GridLayer[]; plans: PlanItem[]; steps: Step[]; next: number }

export const blank = (name = 'My project'): Project => ({ version: 1, name, area: null, layers: [], grids: [], plans: [], steps: [], next: 1 });
export const find = (p: Project, id: string) => p.layers.find((l) => l.id === id) ?? p.grids.find((l) => l.id === id);
export function add(p: Project, x: { layers?: Omit<Layer, 'id'>[]; grids?: Omit<GridLayer, 'id'>[] }): { project: Project; ids: string[] } {
  let n = p.next; const ids: string[] = [], give = <T,>(l: T[] = []) => l.map((v) => { const id = `L${n++}`; ids.push(id); return { ...v, id }; }); const layers = give(x.layers), grids = give(x.grids);
  return { project: { ...p, layers: [...p.layers, ...layers], grids: [...p.grids, ...grids], next: n }, ids };
}
export const remove = (p: Project, id: string): Project => ({ ...p, layers: p.layers.filter((l) => l.id !== id), grids: p.grids.filter((l) => l.id !== id), plans: p.plans.filter((l) => l.id !== id) });

/** Undo and redo. Projects are never changed in place, so keeping old ones costs little. */
export class History { private past: Project[] = []; private future: Project[] = []; constructor(public now: Project, private most = 60) {}
  set(p: Project) { this.past.push(this.now); if (this.past.length > this.most) this.past.shift(); this.future = []; this.now = p; }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  undo() { const p = this.past.pop(); if (p) { this.future.push(this.now); this.now = p; } return !!p; }
  redo() { const p = this.future.pop(); if (p) { this.past.push(this.now); this.now = p; } return !!p; } }

export function save(p: Project): Uint8Array {
  const files: Record<string, Uint8Array> = {}, grids = p.grids.map((g) => { files[`grids/${g.id}.f32`] = new Uint8Array(g.raster.values.buffer, g.raster.values.byteOffset, g.raster.values.byteLength); return { ...g, raster: { grid: g.raster.grid } }; });
  files['project.json'] = strToU8(JSON.stringify({ ...p, grids })); return zipSync(files, { level: 6 });
}
export function open(b: Uint8Array): Project {
  const bad = () => new Error('This is not an FPro project file, or it is damaged.'); let z: Record<string, Uint8Array>, p: Project; try { z = unzipSync(b); p = JSON.parse(strFromU8(z['project.json'])); } catch { throw bad(); }
  if (p.version !== 1) throw new Error('This project was made with a newer FPro. Update FPro to open it.'); if (![p.layers, p.grids, p.plans, p.steps].every(Array.isArray)) throw bad();
  return { ...p, grids: p.grids.map((g) => { const v = z[`grids/${g.id}.f32`], n = g.raster?.grid?.w * g.raster?.grid?.h; if (!v || v.byteLength !== n * 4) throw bad(); return { ...g, raster: { grid: g.raster.grid, values: new Float32Array(v.slice().buffer) } }; }) };
}
