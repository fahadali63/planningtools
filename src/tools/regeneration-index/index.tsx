import { makeIndex } from '../../components/makeIndex';

const c = (name: string, weight: string, better: 'high' | 'low' = 'high') => ({ name, weight, better });
export default makeIndex({
  id: 'regeneration-index',
  intro: 'Rank neighbourhoods for urban regeneration. Enter survey or census values per area; each criterion is scaled 0 to 1 across the areas and combined with your weights. The highest score is the strongest case for intervention.',
  itemLabel: 'Area',
  criteria: [c('Building decay %', '3'), c('Density (persons/acre)', '2'), c('Vacant / derelict plots %', '2'), c('Households without sewer %', '2'), c('Heritage assets (no.)', '1'), c('Land value (Rs/marla)', '1', 'low')],
  items: [
    { name: 'Walled City block A', values: ['55', '310', '8', '20', '12', '900000'] },
    { name: 'Railway colony', values: ['40', '120', '15', '35', '3', '600000'] },
    { name: 'Old industrial area', values: ['35', '60', '30', '50', '1', '450000'] },
  ],
  classes: [{ min: 66, label: 'High priority', tone: 'bad' }, { min: 40, label: 'Medium' }, { min: 0, label: 'Low', tone: 'good' }],
  method: 'Weighted composite index with min-max normalisation (OECD/JRC Handbook on Constructing Composite Indicators, 2008)',
  assumptions: ['Min-max scaling is relative: adding or removing an area changes every score.', 'Criteria and weights are a starting set; agree them with stakeholders.', 'Example values are illustrative, not survey data.'],
});
