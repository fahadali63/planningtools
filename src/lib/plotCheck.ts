// The plot limits shown on the overview and the website. Read from the rules library, never typed in.
import { buildingEnvelope } from '../calc/rules';
import { RULES } from '../data/library';

export const CHECK_ROAD = 30;
export const PLOTS = [5, 7, 10, 20, 40];
export const plotName = (m: number) => (m >= 20 ? `${m / 20} kanal` : `${m} marla`);
export function plotCheck(marla: number) {
  const sqft = marla * 225;
  const env = buildingEnvelope(RULES, sqft, marla, CHECK_ROAD, 'residential', 'approved_scheme');
  // A drawing needs a shape: every size keeps the proportions of a 35 ft wide 10 marla plot.
  const width = Math.round(35 * Math.sqrt(sqft / 2250));
  return { sqft, env, v: env.values, width, depth: sqft / width, oneSide: !!env.values.side_note?.includes('one') };
}
