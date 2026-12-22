import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk } from '../../components/Drawing';
import { fmt, fmtRs } from '../../lib/format';

const C = ['#0f0f11', '#f25c54', '#5c5f66', '#b8b8bd'];
export default makeCalc({
  id: 'low-cost-housing', title: 'Low-cost housing cost model',
  intro: 'Cost one low-cost house and a whole programme: land, plot services, grey structure and finishing. Then test what monthly instalment a family would pay and what income it needs, so you can see where subsidy is required.',
  fields: [
    { key: 'plot', label: 'Plot size', unit: 'marla', value: '3', group: 'Unit' },
    { key: 'covered', label: 'Covered area', unit: 'sq ft', value: '650', group: 'Unit' },
    { key: 'land', label: 'Land cost', unit: 'Rs/marla', value: '400000', group: 'Unit' },
    { key: 'grey', label: 'Grey structure rate', unit: 'Rs/sq ft', typical: 'lc_grey', group: 'Rates' },
    { key: 'finish', label: 'Finishing rate', unit: 'Rs/sq ft', typical: 'lc_finish', group: 'Rates' },
    { key: 'services', label: 'Plot services', unit: 'Rs/plot', typical: 'lc_services', group: 'Rates' },
    { key: 'units', label: 'Houses in programme', unit: 'no.', value: '500', group: 'Programme' },
    { key: 'down', label: 'Down payment', unit: '%', value: '10', group: 'Finance', max: 100 },
    { key: 'rate', label: 'Interest rate', unit: '% per year', value: '5', group: 'Finance', help: 'Subsidised mark-up schemes are lower than market' },
    { key: 'years', label: 'Loan term', unit: 'years', value: '20', group: 'Finance', min: 1 },
    { key: 'share', label: 'Income share for housing', unit: '%', value: '30', group: 'Finance', min: 1, max: 100 },
  ],
  compute: (v) => {
    const parts = [['Land', v.plot * v.land], ['Services', v.services], ['Grey structure', v.covered * v.grey], ['Finishing', v.covered * v.finish]] as [string, number][];
    const unit = parts.reduce((a, p) => a + p[1], 0);
    const loan = unit * (1 - v.down / 100);
    const i = v.rate / 100 / 12, n = v.years * 12;
    const emi = i > 0 ? (loan * i) / (1 - (1 + i) ** -n) : loan / n;
    const income = emi / (v.share / 100);
    let x = 20;
    return {
      results: [
        { label: 'Cost of one house', value: fmtRs(unit), primary: true },
        { label: 'Monthly instalment', value: fmtRs(emi), primary: true },
        { label: 'Household income needed', value: fmtRs(income), unit: 'per month', primary: true },
        { label: 'Programme cost', value: fmtRs(unit * v.units) },
        { label: 'Cost per sq ft covered', value: fmtRs(unit / v.covered) },
        ...parts.map(([n2, c]) => ({ label: n2, value: fmtRs(c), unit: `${fmt((c / unit) * 100, 0)}%` })),
      ],
      figure: (
        <Figure title="Cost of one house" w={640} h={110} label="Stacked bar of house cost components">
          {parts.map(([n2, c], k) => { const w = (c / unit) * 600; const el = <g key={n2}><rect x={x} y={20} width={w} height={28} fill={C[k]} /><text x={x + 4} y={66} style={k < 2 ? lblInk : lbl}>{n2}</text><text x={x + 4} y={80} style={lbl}>{fmt((c / unit) * 100, 0)}%</text></g>; x += w; return el; })}
        </Figure>
      ),
      method: 'Unit cost build-up and annuity (EMI) instalment',
      formula: ['unit cost = plot x land rate + services + covered area x (grey + finishing rate)', 'EMI = L i / (1 - (1 + i)^-n)', 'income needed = EMI / housing share of income'],
      sources: [formulaSource('Cost build-up; annuity formula'), typicalSource('Construction and service rates (Settings); update from the current schedule of rates')],
      assumptions: ['Rates change quickly; check the latest district schedule of rates.', 'Taxes, approvals, and developer margin are excluded.'],
    };
  },
});
