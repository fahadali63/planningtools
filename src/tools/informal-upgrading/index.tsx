import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, GOOD, BAD, FAINT } from '../../components/Drawing';
import { fmt, fmtRs } from '../../lib/format';

export default makeCalc({
  id: 'informal-upgrading', title: 'Informal settlement upgrading',
  intro: 'Plan basic services for a katchi abadi or informal settlement: water points, sanitation, drains, paving and street lights, with a first cost estimate. Enter what exists today; the tool shows the gap for each service.',
  fields: [
    { key: 'hh', label: 'Households', unit: 'HH', value: '1200', group: 'Settlement' },
    { key: 'streets', label: 'Length of streets and lanes', unit: 'm', value: '6000', group: 'Settlement' },
    { key: 'sw', label: 'Average street width', unit: 'm', value: '4', group: 'Settlement' },
    { key: 'taps', label: 'Existing water points', unit: 'no.', value: '40', group: 'Existing' },
    { key: 'lat', label: 'Existing working latrines', unit: 'no.', value: '150', group: 'Existing' },
    { key: 'drain', label: 'Existing drains', unit: 'm', value: '1500', group: 'Existing' },
    { key: 'lights', label: 'Existing street lights', unit: 'no.', value: '30', group: 'Existing' },
    { key: 'tapN', label: 'Households per water point', unit: 'HH', typical: 'up_tap', group: 'Norms', min: 1 },
    { key: 'latN', label: 'Households per latrine', unit: 'HH', typical: 'up_latrine', group: 'Norms', min: 1 },
    { key: 'lightS', label: 'Street light spacing', unit: 'm', typical: 'up_light_m', group: 'Norms', min: 1 },
    { key: 'drainC', label: 'Drain cost', unit: 'Rs/m', typical: 'up_drain_cost', group: 'Costs' },
    { key: 'paveC', label: 'Paving cost', unit: 'Rs/sq m', typical: 'up_paving_cost', group: 'Costs' },
  ],
  compute: (v) => {
    const need = { taps: Math.ceil(v.hh / v.tapN), lat: Math.ceil(v.hh / v.latN), drain: v.streets * 2, lights: Math.ceil(v.streets / v.lightS) };
    const have = { taps: v.taps, lat: v.lat, drain: v.drain, lights: v.lights };
    const rows = [['Water points', 'taps'], ['Latrines', 'lat'], ['Drains (both sides, m)', 'drain'], ['Street lights', 'lights']] as [string, keyof typeof need][];
    const costDrain = Math.max(0, need.drain - have.drain) * v.drainC;
    const costPave = v.streets * v.sw * v.paveC;
    return {
      results: [
        ...rows.map(([n, k]) => ({ label: `${n}: needed / existing`, value: `${fmt(need[k], 0)} / ${fmt(have[k], 0)}`, unit: `gap ${fmt(Math.max(0, need[k] - have[k]), 0)}`, tone: (have[k] >= need[k] ? 'good' : 'bad') as 'good' | 'bad' })),
        { label: 'Drain cost (gap)', value: fmtRs(costDrain), primary: true },
        { label: 'Street paving cost', value: fmtRs(costPave), primary: true },
        { label: 'Cost per household (drains + paving)', value: fmtRs((costDrain + costPave) / v.hh) },
      ],
      figure: (
        <Figure title="Service coverage" note="bar = share of need met today" w={640} h={150} label="Coverage bars for each service">
          {rows.map(([n, k], i) => { const c = Math.min(1, have[k] / need[k]); return <g key={k} transform={`translate(170,${20 + i * 30})`}><text x={-10} y={13} textAnchor="end" style={lbl}>{n.split(' (')[0]}</text><rect width={400} height={16} fill={FAINT} /><rect width={400 * c} height={16} fill={c >= 1 ? GOOD : c < 0.5 ? BAD : '#b7791f'} /><text x={408} y={13} style={lblInk}>{fmt(c * 100, 0)}%</text></g>; })}
        </Figure>
      ),
      method: 'Service norms per household and per street length; unit-rate costing',
      formula: ['needed = households / households per unit', 'drains = 2 x street length; lights = street length / spacing', 'cost = gap x unit rate'],
      sources: [formulaSource('Norm-based service gap analysis'), typicalSource('Service norms and unit costs (Settings)')],
      assumptions: ['Shared water points and latrines are an interim standard; household connections are the goal.', 'Excludes trunk sewer, water source and land regularisation costs.'],
    };
  },
});
