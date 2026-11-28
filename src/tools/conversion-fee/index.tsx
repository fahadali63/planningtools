import { makeCalc } from '../../components/makeCalc';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, MUSTARD, FAINT } from '../../components/Drawing';
import { ruleById } from '../../data/library';
import { citeRule, type Rule } from '../../data/types';
import { fmt, fmtRs } from '../../lib/format';

const RULE_IDS = ['lda-lur-2020-001', 'lda-lur-2014-002', 'punjab-plg-lup-2020-007'];
const CASES = RULE_IDS.flatMap((id) => {
  const r = ruleById(id) as Rule;
  return (r.value as { case: string; rate: string }[]).map((c, i) => ({ value: `${id}|${i}`, label: `${r.document.replace(/Lahore Development Authority/, 'LDA').slice(0, 46)}: ${c.case} (${c.rate})`, rule: r, c }));
});

export default makeCalc({
  id: 'conversion-fee', title: 'Land use conversion fee',
  intro: 'Work out the conversion (commercialisation or reclassification) fee for a plot. The fee is a percentage of the valuation-table value of the whole area owned; the percentages come from the LDA Land Use Rules 2014 and 2020 and the Punjab Local Governments Land Use Rules 2020. Enter the valuation-table rate for your locality from the District Collector rates.',
  fields: [
    { key: 'case', label: 'Rule and case', options: CASES.map((c) => ({ value: c.value, label: c.label })) },
    { key: 'area', label: 'Area owned', unit: 'marla', value: '10' },
    { key: 'rate', label: 'Valuation table rate (for the value named in the case)', unit: 'Rs/marla', value: '', optional: true },
  ],
  compute: (v, raw) => {
    const c = CASES.find((x) => x.value === raw.case) ?? CASES[0];
    const pct = Number(c.c.rate.match(/([\d.]+)\s*%/)?.[1] ?? NaN);
    if (!raw.rate) return { results: [{ label: 'Fee rate', value: `${pct}% of ${c.c.rate.replace(/^[\d.]+%\s*of\s*/, '')}`, primary: true }, { label: 'Valuation table rate', value: 'Not in library: enter value' }], sources: [citeRule(c.rule)], method: 'Percentage of valuation-table value', formula: [], assumptions: [] };
    const value = v.area * v.rate;
    const fee = (value * pct) / 100;
    const W = 640, H = 120;
    return {
      results: [
        { label: 'Conversion fee', value: fmtRs(fee), primary: true },
        { label: 'Fee rate', value: pct, unit: '%', digits: 1, primary: true },
        { label: 'Valuation-table value of the area', value: fmtRs(value) },
        { label: 'Fee per marla', value: fmtRs(fee / v.area) },
        { label: 'Case', value: c.c.case },
      ],
      figure: (
        <Figure title="Fee against land value" w={W} h={H} label={`Fee is ${pct}% of the valuation value`}>
          <rect x={20} y={30} width={600} height={24} fill={FAINT} stroke={INK} strokeWidth={0.5} />
          <rect x={20} y={30} width={(600 * pct) / 100} height={24} fill={MUSTARD} />
          <text x={24} y={76} style={lblInk}>fee {fmtRs(fee)}</text>
          <text x={620} y={76} textAnchor="end" style={lbl}>valuation value {fmtRs(value)} · {fmt(v.area, 1)} marla</text>
        </Figure>
      ),
      method: 'Fee = rate % x valuation-table value of the total area owned',
      formula: ['fee = area x valuation rate x fee %'],
      sources: [citeRule(c.rule), formulaSource('Percentage arithmetic')],
      assumptions: ['The valuation-table rate must be for the use named in the case (commercial, residential, agricultural or existing value).', 'Authorities may notify revised rates, surcharges or instalment terms; confirm before payment.', 'The 2014 and 2020 LDA rules differ for several cases; the 2020 rules replace the 2014 rules for new cases.'],
    };
  },
});
