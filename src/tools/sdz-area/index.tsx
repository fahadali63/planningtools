import { makeCalc } from '../../components/makeCalc';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, MUSTARD } from '../../components/Drawing';
import { ruleById } from '../../data/library';
import { citeRule, type Rule } from '../../data/types';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'sdz-area', title: 'Site development zone area',
  intro: 'Size a site development zone (SDZ) for the next planning period: project the population at the census growth rate, divide the extra people by the target density and add the existing built-up area. Defaults follow the SDZ training example in your project files (2017 and 2023 census, 88 persons per acre); the horizon comes from the Punjab Land Use Rules 2020.',
  fields: [
    { key: 'p0', label: 'Population, earlier census', unit: 'persons', value: '2188036', group: 'Census' },
    { key: 'y0', label: 'Earlier census year', unit: 'year', value: '2017', group: 'Census' },
    { key: 'p1', label: 'Population, latest census', unit: 'persons', value: '2629415', group: 'Census' },
    { key: 'y1', label: 'Latest census year', unit: 'year', value: '2023', group: 'Census' },
    { key: 'eba', label: 'Existing built-up area (EBA)', unit: 'acres', value: '35854', group: 'Land' },
    { key: 'density', label: 'Density for new growth', unit: 'persons/acre', value: '88', group: 'Land', min: 1, help: 'Existing gross density, or the density the plan aims for' },
    { key: 'h', label: 'Planning horizon', unit: 'years', value: '', optional: true, group: 'Horizon', help: 'Leave empty to use the library value' },
  ],
  compute: (v, raw) => {
    const hRule = ruleById('punjab-plg-lup-2020-006') as Rule;
    const H = raw.h ? v.h : Number(hRule.value);
    if (v.y1 <= v.y0) return { results: [], sources: [], method: '', formula: [], assumptions: [], error: 'Latest census year must be after the earlier one.' };
    const r = (v.p1 / v.p0) ** (1 / (v.y1 - v.y0)) - 1;
    const pH = v.p1 * (1 + r) ** H;
    const extra = pH - v.p1;
    const need = extra / v.density;
    const sdz = v.eba + need;
    const W = 640, H2 = 300, cx = 200, cy = 150;
    const R0 = 110 * Math.sqrt(v.eba / sdz), R1 = 110;
    return {
      results: [
        { label: 'Growth rate', value: r * 100, unit: '% per year', digits: 2, primary: true },
        { label: `Population in ${fmt(v.y1 + H, 0)}`, value: pH, digits: 0, primary: true },
        { label: 'Extra people to house', value: extra, digits: 0 },
        { label: 'New land needed', value: need, unit: 'acres', digits: 0, primary: true },
        { label: 'SDZ total (EBA + new land)', value: sdz, unit: 'acres', digits: 0, primary: true },
        { label: 'Growth over EBA', value: (need / v.eba) * 100, unit: '%', digits: 1 },
      ],
      figure: (
        <Figure title="Built-up area and SDZ" note="circles drawn with equal-area scaling" w={W} h={H2} label="Concentric circles: existing built-up area and site development zone">
          <circle cx={cx} cy={cy} r={R1} fill="rgba(110,110,118,0.18)" stroke={MUSTARD} strokeDasharray="5 4" />
          <circle cx={cx} cy={cy} r={R0} fill="url(#fp-hatch-ink)" stroke={INK} />
          <text x={cx} y={cy + 4} textAnchor="middle" style={lblInk}>EBA {fmt(v.eba, 0)} ac</text>
          <text x={cx} y={cy - R1 - 8} textAnchor="middle" style={lbl}>SDZ {fmt(sdz, 0)} ac</text>
          <g transform="translate(380,80)">
            <text style={lblInk}>{fmt(v.y1, 0)} → {fmt(v.y1 + H, 0)}</text>
            <text y={20} style={lbl}>{fmt(v.p1, 0)} → {fmt(pH, 0)} people</text>
            <text y={40} style={lbl}>+{fmt(need, 0)} acres at {fmt(v.density, 0)} p/ac</text>
            <text y={60} style={lbl}>growth {fmt(r * 100, 2)}% a year</text>
          </g>
        </Figure>
      ),
      method: 'Geometric growth from two censuses; land need = added population / density',
      formula: ['r = (P1 / P0)^(1 / (t1 - t0)) - 1', 'P_h = P1 (1 + r)^h', 'new land = (P_h - P1) / density; SDZ = EBA + new land'],
      sources: [...(raw.h ? [] : [citeRule(hRule)]), formulaSource('Geometric population projection; area-density method')],
      assumptions: ['Defaults are the Gujranwala example from the SDZ training material, for illustration.', 'Add land for roads, services and constraints (flood plain, protected land) before drawing the boundary.', 'Infill of vacant land inside the EBA reduces the land needed.'],
    };
  },
});
