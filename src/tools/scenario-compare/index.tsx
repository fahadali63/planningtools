import { makeIndex } from '../../components/makeIndex';

const c = (name: string, weight: string, better: 'high' | 'low' = 'high') => ({ name, weight, better });
export default makeIndex({
  id: 'scenario-compare',
  intro: 'Compare planning scenarios side by side on outputs from the other tools: saleable area, cost, NPV, trips, open space. Values are scaled across scenarios and weighted, so you can see which scenario performs best overall and why.',
  itemLabel: 'Scenario',
  criteria: [c('Saleable area %', '2'), c('Open space %', '2'), c('Project cost (Rs m)', '2', 'low'), c('NPV (Rs m)', '3'), c('Peak hour trips', '1', 'low'), c('Households served', '2')],
  items: [
    { name: 'A: plots only', values: ['62', '7', '850', '240', '1800', '1200'] },
    { name: 'B: plots + apartments', values: ['58', '10', '1100', '310', '2400', '2100'] },
    { name: 'C: low density', values: ['55', '14', '700', '150', '1100', '800'] },
  ],
  method: 'Weighted sum of min-max normalised scenario indicators',
  assumptions: ['Take each indicator from the same method for every scenario.', 'Min-max scaling only compares the scenarios entered; it does not say whether any scenario is good in absolute terms.'],
});
