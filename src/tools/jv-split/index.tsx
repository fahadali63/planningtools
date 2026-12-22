import { makeCalc } from '../../components/makeCalc';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk } from '../../components/Drawing';
import { fmt, fmtRs } from '../../lib/format';

const C = ['#0f0f11', '#f25c54', '#5c5f66'];
export default makeCalc({
  id: 'jv-split', title: 'Joint venture / SPV split',
  intro: 'Split a joint-venture project between the landowner, the planner/developer and the investor. Each party is credited with what it brings (land value, development work, cash); profit is shared in proportion, or by an agreed fixed share. Follows the SPV structure in your parking-plaza project brief.',
  fields: [
    { key: 'land', label: 'Land contributed (value)', unit: 'Rs', value: '120000000', group: 'Contributions' },
    { key: 'dev', label: 'Planning, approvals, management (value)', unit: 'Rs', value: '15000000', group: 'Contributions' },
    { key: 'cash', label: 'Investor cash (construction)', unit: 'Rs', value: '85000000', group: 'Contributions' },
    { key: 'revenue', label: 'Total revenue (sales or capitalised rent)', unit: 'Rs', value: '300000000', group: 'Project' },
    { key: 'cost', label: 'Total project cost', unit: 'Rs', value: '100000000', group: 'Project', help: 'Usually the investor cash plus approvals and fees' },
    { key: 'mode', label: 'Profit sharing', options: [{ value: 'pro', label: 'In proportion to contributions' }, { value: 'fixed', label: 'Agreed fixed shares' }] },
    { key: 'f1', label: 'Fixed share: landowner', unit: '%', value: '50', group: 'Agreed shares (if fixed)', max: 100 },
    { key: 'f2', label: 'Fixed share: developer', unit: '%', value: '15', group: 'Agreed shares (if fixed)', max: 100 },
    { key: 'f3', label: 'Fixed share: investor', unit: '%', value: '35', group: 'Agreed shares (if fixed)', max: 100 },
  ],
  compute: (v, raw) => {
    const contrib = [v.land, v.dev, v.cash];
    const tot = contrib.reduce((a, b) => a + b, 0) || 1;
    const fixed = raw.mode === 'fixed';
    if (fixed && Math.abs(v.f1 + v.f2 + v.f3 - 100) > 0.01) return { results: [], sources: [], method: '', formula: [], assumptions: [], error: 'Fixed shares must add up to 100%.' };
    const share = fixed ? [v.f1, v.f2, v.f3].map((x) => x / 100) : contrib.map((c) => c / tot);
    const profit = v.revenue - v.cost;
    const names = ['Landowner', 'Developer', 'Investor'];
    const payout = share.map((s, i) => profit * s + (i === 2 ? v.cost : 0));
    let x = 20;
    return {
      results: [
        { label: 'Profit to share', value: fmtRs(profit), primary: true, tone: profit < 0 ? 'bad' : undefined },
        ...names.map((n, i) => ({ label: `${n} share`, value: share[i] * 100, unit: `% · ${fmtRs(profit * share[i])} profit`, digits: 1, primary: true })),
        { label: 'Investor return on cash', value: v.cash ? ((payout[2] - v.cash) / v.cash) * 100 : null, unit: '%', digits: 1 },
        { label: 'Landowner multiple on land value', value: v.land ? (profit * share[0]) / v.land : null, unit: 'x', digits: 2 },
      ],
      figure: (
        <Figure title="Profit split" w={640} h={110} label="Stacked bar of profit shares">
          {names.map((n, i) => { const w = share[i] * 600; const el = <g key={n}><rect x={x} y={20} width={w} height={28} fill={C[i]} /><text x={x + 4} y={66} style={i < 2 ? lblInk : lbl}>{n}</text><text x={x + 4} y={80} style={lbl}>{fmt(share[i] * 100, 0)}%</text></g>; x += w; return el; })}
        </Figure>
      ),
      method: 'Contribution-weighted (or agreed) profit sharing after cost recovery',
      formula: ['profit = revenue - cost', 'share = contribution / total contributions (or agreed %)', 'investor payout = cost recovered + profit share'],
      sources: [formulaSource('Joint-venture equity split')],
      assumptions: ['A simple, undiscounted split; use Scheme Financial Feasibility for timing and NPV.', 'Land value should be an agreed valuation, not the asking price.', 'Tax, conversion fees and SPV costs should be in the project cost.'],
    };
  },
});
