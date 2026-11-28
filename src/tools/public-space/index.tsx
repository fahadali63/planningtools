import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, Dim, TreeElev, lbl, lblInk, INK, MUSTARD, GOOD, FAINT } from '../../components/Drawing';
import { ruleById } from '../../data/library';
import { citeRule, type Rule } from '../../data/types';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'public-space', title: 'Public space design kit',
  intro: 'Programme a park or public square: how much play area, paths, benches, trees, lights and a walking track it can hold, and how many people it serves. The plan sketch shows a typical arrangement: perimeter walking track, central lawn, play corner and tree belt.',
  fields: [
    { key: 'w', label: 'Park width', unit: 'ft', value: '300', group: 'Size', min: 20 },
    { key: 'd', label: 'Park depth', unit: 'ft', value: '200', group: 'Size', min: 20 },
    { key: 'play', label: 'Play area share', unit: '%', typical: 'ps_play_pct', group: 'Programme', max: 100 },
    { key: 'paved', label: 'Paths and plaza share', unit: '%', typical: 'ps_paved_pct', group: 'Programme', max: 100 },
    { key: 'bench', label: 'Benches per acre', unit: 'no.', typical: 'ps_bench_per_acre', group: 'Programme' },
    { key: 'trees', label: 'Trees per acre', unit: 'no.', typical: 'ps_trees_per_acre', group: 'Programme' },
    { key: 'light', label: 'Light spacing', unit: 'm', typical: 'ps_light_spacing', group: 'Programme', min: 1 },
    { key: 'users', label: 'Peak users per acre', unit: 'persons', typical: 'ps_users_per_acre', group: 'Programme' },
  ],
  compute: (v) => {
    const sqft = v.w * v.d, ac = sqft / 43560;
    const track = 2 * (v.w + v.d) - 8 * 10; // inset 10 ft from edge
    const trackM = track * 0.3048;
    const ruleN = ruleById('nrm-1986-park-005') as Rule;
    const W = 680, H = 380, k = Math.min(600 / v.w, 300 / v.d), ox = (W - v.w * k) / 2, oy = 30;
    const inset = 10 * k, tw = 8 * k;
    const pw = Math.sqrt((sqft * v.play) / 100), pd = pw;
    return {
      results: [
        { label: 'Park area', value: ac, unit: `acres · ${fmt(ac * 8, 1)} kanal`, digits: 2, primary: true },
        { label: 'Walking track (one loop)', value: trackM, unit: `m · ${fmt(1000 / trackM, 1)} loops per km`, digits: 0, primary: true },
        { label: 'Play area', value: (sqft * v.play) / 100, dim: 'area', digits: 0 },
        { label: 'Paths and plaza', value: (sqft * v.paved) / 100, dim: 'area', digits: 0 },
        { label: 'Lawn and planting', value: sqft * (1 - (v.play + v.paved) / 100), dim: 'area', digits: 0 },
        { label: 'Benches', value: Math.ceil(ac * v.bench), digits: 0 },
        { label: 'Trees', value: Math.ceil(ac * v.trees), digits: 0 },
        { label: 'Path lights', value: Math.ceil(trackM / v.light), digits: 0 },
        { label: 'Peak users it can serve', value: ac * v.users, digits: 0 },
      ],
      figure: (
        <Figure title="Park sketch" note="programme diagram, not a design" w={W} h={H} label="Plan of a park with track, lawn, play area and trees">
          <rect x={ox} y={oy} width={v.w * k} height={v.d * k} fill="rgba(47,125,79,0.10)" stroke={INK} strokeWidth={1.5} />
          <rect x={ox + inset} y={oy + inset} width={v.w * k - 2 * inset} height={v.d * k - 2 * inset} rx={14} fill="none" stroke={MUSTARD} strokeWidth={tw} opacity={0.55} />
          <rect x={ox + inset + tw} y={oy + inset + tw} width={pw * k} height={pd * k} fill="url(#fp-hatch)" stroke={INK} strokeWidth={0.75} />
          <text x={ox + inset + tw + 6} y={oy + inset + tw + 16} style={lblInk}>play</text>
          <circle cx={ox + (v.w * k) / 2} cy={oy + (v.d * k) / 2} r={Math.min(v.w, v.d) * k * 0.14} fill="#fff" stroke={INK} strokeWidth={0.75} />
          <text x={ox + (v.w * k) / 2} y={oy + (v.d * k) / 2 + 4} textAnchor="middle" style={lbl}>plaza</text>
          {Array.from({ length: Math.min(60, Math.ceil((2 * (v.w + v.d)) / 30)) }, (_, i) => { const nT = Math.min(60, Math.ceil((2 * (v.w + v.d)) / 30)); const t = (i / nT) * 2 * (v.w + v.d); let x = 0, y = 0; if (t < v.w) { x = t; y = 3; } else if (t < v.w + v.d) { x = v.w - 3; y = t - v.w; } else if (t < 2 * v.w + v.d) { x = 2 * v.w + v.d - t; y = v.d - 3; } else { x = 3; y = 2 * (v.w + v.d) - t; } return <circle key={i} cx={ox + x * k} cy={oy + y * k} r={4} fill="rgba(47,125,79,0.35)" stroke={GOOD} strokeWidth={0.5} />; })}
          <Dim x1={ox} y1={oy + v.d * k + 18} x2={ox + v.w * k} y2={oy + v.d * k + 18} text={`${fmt(v.w, 0)} ft`} side={-1} offset={20} />
          <text x={ox + v.w * k} y={oy + v.d * k + 44} textAnchor="end" style={lbl}>track {fmt(trackM, 0)} m · {Math.ceil(ac * v.trees)} trees</text>
          <rect x={ox} y={oy + v.d * k + 30} width={10} height={10} fill={FAINT} />
          <g transform={`translate(${ox + 20},${oy + v.d * k + 66})`}><TreeElev x={0} y={0} h={22} /></g>
        </Figure>
      ),
      method: 'Programme shares of park area; perimeter walking track; per-acre furniture and planting ratios',
      formula: ['area = width x depth', 'track ≈ 2 (W + D) less corner insets', 'benches, trees = acres x per-acre ratio; lights = track / spacing'],
      sources: [citeRule(ruleN), formulaSource('Area programme arithmetic'), typicalSource('Programme shares and furniture ratios (Settings)')],
      assumptions: ['Programme ratios are design rules of thumb, not regulations.', 'The NRM standard cited sets how many mohalla parks a population needs, not their contents.'],
    };
  },
});
