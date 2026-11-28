import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk } from '../../components/Drawing';
import { fmt } from '../../lib/format';

const C = ['#0b0b0c', '#f2b92b', '#6a675f', '#b0ada3', '#3d3c38', '#c38e10'];
export default makeCalc({
  id: 'carbon', title: 'Embodied carbon',
  intro: 'Estimate the embodied carbon of a plan or building from its main materials. Take quantities from the Material Quantity Estimator or the BOQ; the result shows which material dominates and the carbon per square foot built.',
  fields: [
    { key: 'cement', label: 'Cement', unit: 'bags (50 kg)', value: '2000', group: 'Quantities' },
    { key: 'steel', label: 'Steel', unit: 'tonnes', value: '40', group: 'Quantities' },
    { key: 'bricks', label: 'Bricks', unit: 'no.', value: '300000', group: 'Quantities' },
    { key: 'sand', label: 'Sand', unit: 'cu ft', value: '30000', group: 'Quantities' },
    { key: 'agg', label: 'Crush / aggregate', unit: 'cu ft', value: '20000', group: 'Quantities' },
    { key: 'asphalt', label: 'Asphalt', unit: 'tonnes', value: '0', group: 'Quantities' },
    { key: 'floor', label: 'Covered area built', unit: 'sq ft', value: '40000', group: 'Quantities', min: 1 },
    { key: 'efc', label: 'Cement factor', unit: 'kg/kg', typical: 'ef_cement', group: 'Emission factors' },
    { key: 'efs', label: 'Steel factor', unit: 'kg/kg', typical: 'ef_steel', group: 'Emission factors' },
    { key: 'efb', label: 'Brick factor', unit: 'kg/brick', typical: 'ef_brick', group: 'Emission factors' },
    { key: 'efsa', label: 'Sand factor', unit: 'kg/kg', typical: 'ef_sand', group: 'Emission factors' },
    { key: 'efa', label: 'Aggregate factor', unit: 'kg/kg', typical: 'ef_aggregate', group: 'Emission factors' },
    { key: 'efas', label: 'Asphalt factor', unit: 'kg/kg', typical: 'ef_asphalt', group: 'Emission factors' },
  ],
  compute: (v) => {
    const parts = [
      ['Cement', v.cement * 50 * v.efc], ['Steel', v.steel * 1000 * v.efs], ['Bricks', v.bricks * v.efb],
      ['Sand', v.sand * 0.0283168 * 1600 * v.efsa], ['Aggregate', v.agg * 0.0283168 * 1550 * v.efa], ['Asphalt', v.asphalt * 1000 * v.efas],
    ] as [string, number][];
    const tot = parts.reduce((a, p) => a + p[1], 0);
    let x = 20;
    return {
      results: [
        { label: 'Embodied carbon', value: tot / 1000, unit: 't CO2e', digits: 1, primary: true },
        { label: 'Per sq ft built', value: tot / v.floor, unit: 'kg CO2e/sq ft', digits: 1, primary: true },
        { label: 'Trees for a year to offset (20 kg each)', value: tot / 20, digits: 0 },
        ...parts.map(([n, kg]) => ({ label: n, value: kg / 1000, unit: `t · ${fmt((kg / Math.max(tot, 1)) * 100, 0)}%`, digits: 1 })),
      ],
      figure: (
        <Figure title="Where the carbon is" w={640} h={110} label="Stacked bar of embodied carbon by material">
          {parts.map(([n, kg], i) => { const w = (kg / Math.max(tot, 1)) * 600; const el = <g key={n}><rect x={x} y={20} width={w} height={28} fill={C[i]} />{w > 50 && <text x={x + 4} y={66} style={i < 2 ? lblInk : lbl}>{n}</text>}{w > 50 && <text x={x + 4} y={80} style={lbl}>{fmt((kg / tot) * 100, 0)}%</text>}</g>; x += w; return el; })}
        </Figure>
      ),
      method: 'Quantity x embodied carbon factor (cradle to gate), summed by material',
      formula: ['carbon = sum(quantity in kg x factor)', 'sand 1,600 kg/m³, aggregate 1,550 kg/m³, 1 cu ft = 0.0283 m³'],
      sources: [formulaSource('Embodied carbon accounting (cradle to gate, A1-A3)'), typicalSource('Factors after the ICE database (Univ. of Bath); verify for local materials')],
      assumptions: ['Transport, construction energy and operational energy are excluded.', 'Pakistani kiln bricks can be more carbon-intensive than the factor used; edit it if you have local data.'],
    };
  },
});
