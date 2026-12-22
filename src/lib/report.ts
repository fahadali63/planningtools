// Results kept for the report builder, saved on this device.
import { readJson, writeJson } from './storage';
export interface Clip { id: string; tool: string; title: string; date: string; text: string }
const KEY = 'fpro:report-clips';
export const readClips = () => readJson<Clip[]>(KEY, []);
export const writeClips = (c: Clip[]) => writeJson(KEY, c);
export function addClip(c: Omit<Clip, 'id' | 'date'>) {
  writeClips([...readClips(), { ...c, id: `${Date.now()}`, date: new Date().toISOString().slice(0, 10) }]);
}
