import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, GOOD, FAINT } from '../../components/Drawing';
import { ruleById } from '../../data/library';
import { citeRule, type Rule } from '../../data/types';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'tree-cooling', title: 'Tree planting and cooling',
  intro: 'How many trees does an area need to reach a canopy cover target, and roughly how much cooler would it be? Also checks the tree plantation rule for housing schemes (trees per kanal of gross area).',
  fields: [
    { key: 'area', label: 'Area', unit: 'kanal', value: '200', group: 'Area' },
    { key: 'now', label: 'Existing canopy cover', unit: '%', value: '5', group: 'Area', max: 100 },
    { key: 'target', label: 'Target canopy cover', unit: '%', value: '20', group: 'Area', max: 100 },
    { key: 'canopy', label: 'Canopy per mature tree', unit: 'sq m', typical: 'tree_canopy_m2', group: 'Factors', min: 1 },
    { key: 'cool', label: 'Cooling per 1% canopy', unit: 'deg C', typical: 'cooling_per_pct', group: 'Factors' },
    { key: 'co2', label: 'CO2 per mature tree', unit: 'kg/yr', typical: 'tree_co2', group: 'Factors' },
  ],
  compute: (v) => {
    const rule = ruleById('punjab-phs-2022-002') as Rule;
    const m2 = v.area * 20 * 225 * 0.09290304;
    const add = Math.max(0, v.target - v.now);
    const trees = Math.ceil((m2 * add) / 100 / v.canopy);
    const ruleTrees = Math.ceil(v.area * 10);
    const W = 640, H = 200;
    const cell = (pct: number, x: number, label: string) => {
      const n = 100, cols = 10, dots = Math.round(pct);
      return <g transform={`translate(${x},30)`}>{Array.from({ length: n }, (_, i) => <rect key={i} x={(i % cols) * 13} y={Math.floor(i / cols) * 13} width={11} height={11} fill={i < dots ? 'rgba(47,125,79,0.55)' : FAINT} />)}<text y={146} style={lblInk}>{label}</text><text y={160} style={lbl}>{fmt(pct, 0)}% canopy</text></g>;
    };
    return {
      results: [
        { label: 'Trees to plant for the target', value: trees, digits: 0, primary: true },
        { label: 'Estimated daytime cooling', value: add * v.cool, unit: 'deg C', digits: 1, primary: true },
        { label: 'Trees required by the housing scheme rule (10 per kanal)', value: ruleTrees, digits: 0 },
        { label: 'CO2 taken up once mature', value: (trees * v.co2) / 1000, unit: 't/year', digits: 1 },
        { label: 'Canopy added', value: (m2 * add) / 100, unit: 'sq m', digits: 0 },
      ],
      figure: (
        <Figure title="Canopy cover" note="each square = 1% of the area" w={W} h={H} label={`Canopy now ${v.now}%, target ${v.target}%`}>
          {cell(v.now, 40, 'Now')}{cell(v.target, 260, 'Target')}
          <text x={470} y={90} style={{ ...lblInk, fill: GOOD, fontSize: 14 }}>+{fmt(trees, 0)} trees</text>
          <text x={470} y={110} style={lbl}>about {fmt(add * v.cool, 1)} °C cooler by day</text>
          <line x1={190} y1={95} x2={240} y2={95} stroke={INK} markerEnd="" />
        </Figure>
      ),
      method: 'Canopy area to tree count; cooling as a linear factor per % canopy',
      formula: ['trees = area x (target % - existing %) / canopy per tree', 'cooling = (target % - existing %) x cooling per 1%', 'scheme rule = 10 trees x gross kanal'],
      sources: [citeRule(rule), formulaSource('Canopy arithmetic'), typicalSource('Canopy size, cooling factor and CO2 uptake (Settings)')],
      assumptions: ['Cooling factors in studies range roughly 0.05 to 0.2 °C per 1% canopy; local results vary with species, irrigation and wind.', 'Young trees give a fraction of mature canopy for 5 to 10 years.', 'Prefer native species, as the scheme rule asks.'],
    };
  },
});
