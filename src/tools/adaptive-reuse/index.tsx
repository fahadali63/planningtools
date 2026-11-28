import { makeIndex } from '../../components/makeIndex';

const c = (name: string, weight: string, better: 'high' | 'low' = 'high') => ({ name, weight, better });
export default makeIndex({
  id: 'adaptive-reuse',
  intro: 'Compare reuse options for an old building (for example a haveli as a boutique hotel, a museum, a school or offices). Score each option 1 to 5; cost and loss of heritage fabric are scored low-is-better.',
  itemLabel: 'Reuse option',
  scale: [1, 5],
  criteria: [c('Fit with building layout', '2'), c('Heritage fabric kept', '3'), c('Market demand', '2'), c('Revenue potential', '2'), c('Conversion cost', '2', 'low'), c('Community benefit', '1'), c('Access and parking', '1')],
  items: [
    { name: 'Boutique hotel', values: ['3', '3', '4', '5', '4', '2', '2'] },
    { name: 'Museum / gallery', values: ['4', '5', '2', '2', '3', '5', '2'] },
    { name: 'Offices', values: ['3', '3', '3', '3', '2', '2', '3'] },
  ],
  classes: [{ min: 65, label: 'Strong', tone: 'good' }, { min: 45, label: 'Possible' }, { min: 0, label: 'Weak', tone: 'bad' }],
  method: 'Weighted multi-criteria scoring of reuse options (1-5 scale)',
  assumptions: ['Check the building against conservation rules before any option is pursued.', 'Follow up the leading option with Scheme Financial Feasibility for cash flow.'],
});
