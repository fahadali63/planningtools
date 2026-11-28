import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, MUSTARD, GOOD, FAINT } from '../../components/Drawing';
import { ruleById } from '../../data/library';
import { citeRule, type Rule } from '../../data/types';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'green-infra', title: 'Green infrastructure',
  intro: 'Check green and open space against population: green space per person, the parks standard per 1,000 people from the National Reference Manual, and how much rain the green area soaks up compared with paved ground.',
  fields: [
    { key: 'pop', label: 'Population', unit: 'persons', value: '25000' },
    { key: 'green', label: 'Existing parks and green', unit: 'acres', value: '8' },
    { key: 'target', label: 'Target green per person', unit: 'sq m', typical: 'green_m2_pp' },
    { key: 'rain', label: 'Design storm depth', unit: 'mm', value: '50' },
  ],
  compute: (v) => {
    const std = ruleById('nrm-1986-park-006') as Rule;
    const r = std.value as { min_ha_per_1000: number; max_ha_per_1000: number };
    const greenM2 = v.green * 4046.8564;
    const pp = greenM2 / Math.max(v.pop, 1);
    const nrmMin = (v.pop / 1000) * r.min_ha_per_1000 * 2.4710538, nrmMax = (v.pop / 1000) * r.max_ha_per_1000 * 2.4710538;
    const needTarget = (v.pop * v.target) / 4046.8564;
    const soak = greenM2 * (v.rain / 1000) * (1 - 0.15) - greenM2 * (v.rain / 1000) * (1 - 0.9);
    const W = 640, H = 150, max = Math.max(v.green, nrmMax, needTarget) * 1.1, k = 480 / max;
    const bar = (y: number, val: number, c: string, t: string) => <g transform={`translate(130,${y})`}><rect width={val * k} height={16} fill={c} /><text x={-10} y={12} textAnchor="end" style={lbl}>{t}</text><text x={val * k + 6} y={12} style={lblInk}>{fmt(val, 1)} ac</text></g>;
    return {
      results: [
        { label: 'Green space per person', value: pp, unit: 'sq m', digits: 1, primary: true, tone: pp >= v.target ? 'good' : 'bad' },
        { label: 'Parks needed (NRM, low end)', value: nrmMin, unit: 'acres', digits: 1, primary: true, tone: v.green >= nrmMin ? 'good' : 'bad' },
        { label: 'Parks needed (NRM, high end)', value: nrmMax, unit: 'acres', digits: 1 },
        { label: 'Green needed for target per person', value: needTarget, unit: 'acres', digits: 1 },
        { label: 'Shortfall against NRM low end', value: Math.max(0, nrmMin - v.green), unit: 'acres', digits: 1 },
        { label: 'Extra rain soaked up vs paving (one storm)', value: soak, unit: 'cu m', digits: 0 },
      ],
      figure: (
        <Figure title="Green space against standards" w={W} h={H} label="Bars comparing existing green with standards">
          {bar(20, v.green, GOOD, 'existing')}{bar(50, nrmMin, FAINT, 'NRM low')}{bar(80, nrmMax, FAINT, 'NRM high')}{bar(110, needTarget, MUSTARD, `${v.target} m²/person`)}
        </Figure>
      ),
      method: 'Area per person and per-1,000 park standard; runoff difference with runoff coefficients 0.15 (grass) vs 0.90 (paving)',
      formula: ['green per person = green area / population', 'parks needed = population / 1000 x ha per 1000', 'rain kept = area x storm depth x (0.90 - 0.15)'],
      sources: [citeRule(std), formulaSource('Area ratios; rational-method runoff coefficients'), typicalSource('Target green per person (Settings)')],
      assumptions: ['The 9 sq m per person target is a widely quoted planning benchmark, not a Pakistani regulation.', 'Runoff coefficients are typical textbook values.'],
    };
  },
});
