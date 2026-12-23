import { expect, it } from 'vitest';
import type { Feature } from '../calc/geo';
import { readSteps, runSteps, type Step } from './steps';
const pts = { id: 'x', name: 'Schools', feats: [74, 74.01].map((x): Feature => ({ name: 's', type: 'Point', coords: [[x, 31]], props: {} })) }, steps: Step[] = [{ op: 'buffer', a: { name: 'Schools' }, params: { metres: 1000 } }, { op: 'dissolve', a: { step: 0 }, params: {} }];
it('runs steps on each other and survives being saved', async () => { const got: number[] = []; await runSteps(readSteps(JSON.stringify({ fpro: 'gis-steps', steps })), (n) => (n === 'Schools' ? pts : undefined), undefined, (_, a) => got.push(a.layers![0].feats.length)); expect(got).toEqual([2, 1]); });
it('explains what is missing', async () => { await expect(runSteps(steps, () => undefined, undefined, () => {})).rejects.toThrow(/Step 1, Buffer, needs a layer called "Schools"/); expect(() => readSteps('{"fpro":"gis-steps","steps":[{"op":"buffer","a":{"step":3},"params":{}}]}')).toThrow(/does not come before/); expect(() => readSteps('{"fpro":"gis-steps","steps":[{"op":"zzz","params":{}}]}')).toThrow(/does not have/); expect(() => readSteps('x')).toThrow(/damaged/); });
