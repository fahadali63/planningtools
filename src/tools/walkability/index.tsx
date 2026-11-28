import { makeIndex } from '../../components/makeIndex';

const c = (name: string, weight: string, better: 'high' | 'low' = 'high') => ({ name, weight, better });
export default makeIndex({
  id: 'walkability',
  intro: 'Walkability audit of street segments. Walk each segment and score it 1 (poor) to 5 (good) on each item; encroachment and conflict with traffic are scored low-is-better. The index ranks segments for footpath improvement.',
  itemLabel: 'Segment',
  scale: [1, 5],
  criteria: [c('Footpath present and continuous', '3'), c('Footpath width', '2'), c('Encroachment (stalls, parking)', '2', 'low'), c('Safe crossings', '2'), c('Shade and trees', '1'), c('Street lighting', '1'), c('Conflict with vehicles', '2', 'low'), c('Disabled access (ramps)', '1')],
  items: [
    { name: 'Main bazaar', values: ['2', '2', '5', '1', '1', '3', '5', '1'] },
    { name: 'School road', values: ['4', '3', '2', '3', '3', '4', '3', '2'] },
  ],
  classes: [{ min: 70, label: 'Good', tone: 'good' }, { min: 45, label: 'Fair' }, { min: 0, label: 'Poor', tone: 'bad' }],
  method: 'Street audit scored 1-5 per item, weighted composite (after Global Walkability Index, Krambeck 2006)',
  assumptions: ['Audit each segment at the busiest time of day.', 'Weights reflect a pedestrian-safety emphasis; edit them.'],
});
