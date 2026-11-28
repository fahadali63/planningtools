import { makeCalc } from '../../components/makeCalc';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, WATER, BAD, GOOD, MUSTARD } from '../../components/Drawing';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'flood-screener', title: 'Flood and drainage screening',
  intro: 'A first check of flood and drainage risk for a site or scheme: how high the site sits above the highest flood level, how far it is from a river or nullah, whether the drains have an outfall, and how much extra runoff development will make. The section drawing shows the levels.',
  fields: [
    { key: 'gl', label: 'Lowest ground level on site', unit: 'm', value: '211.2', group: 'Levels', allowNegative: true },
    { key: 'hfl', label: 'Highest flood level (HFL)', unit: 'm', value: '211.6', group: 'Levels', allowNegative: true, help: 'From the irrigation / flood department or flood marks' },
    { key: 'fb', label: 'Freeboard you want above HFL', unit: 'm', value: '0.6', group: 'Levels' },
    { key: 'dist', label: 'Distance to river, nullah or drain', unit: 'm', value: '350', group: 'Site' },
    { key: 'outfall', label: 'Drain outfall available', options: [{ value: 'yes', label: 'Yes, with capacity' }, { value: 'limited', label: 'Yes, but limited' }, { value: 'no', label: 'No outfall' }] },
    { key: 'area', label: 'Site area', unit: 'acres', value: '50', group: 'Runoff' },
    { key: 'c0', label: 'Runoff coefficient now', unit: '', value: '0.3', group: 'Runoff', max: 1 },
    { key: 'c1', label: 'Runoff coefficient after development', unit: '', value: '0.7', group: 'Runoff', max: 1 },
    { key: 'i', label: 'Design rainfall intensity', unit: 'mm/h', value: '60', group: 'Runoff' },
  ],
  compute: (v, raw) => {
    const margin = v.gl - v.hfl;
    const raise = Math.max(0, v.hfl + v.fb - v.gl);
    const q0 = (v.c0 * v.i * v.area * 0.4047) / 360, q1 = (v.c1 * v.i * v.area * 0.4047) / 360;
    const flags = [
      margin < 0 ? 'Site is below the HFL' : margin < v.fb ? 'Site is less than the freeboard above HFL' : null,
      v.dist < 200 ? 'Within 200 m of a watercourse' : null,
      raw.outfall === 'no' ? 'No drain outfall' : raw.outfall === 'limited' ? 'Outfall capacity limited' : null,
      q1 > 1.5 * q0 ? 'Development more than doubles peak runoff' : null,
    ].filter(Boolean) as string[];
    const level = flags.length >= 3 ? 'High' : flags.length >= 1 ? 'Medium' : 'Low';
    const W = 640, H = 220, y = (z: number) => 170 - (z - (Math.min(v.gl, v.hfl) - 0.5)) * 60;
    return {
      results: [
        { label: 'Screening result', value: `${level} risk`, primary: true, tone: level === 'Low' ? 'good' : 'bad', note: flags.join('; ') || 'No flags raised' },
        { label: 'Site level above HFL', value: margin, unit: 'm', digits: 2, primary: true, tone: margin >= v.fb ? 'good' : 'bad' },
        { label: 'Filling needed to reach HFL + freeboard', value: raise, unit: 'm', digits: 2 },
        { label: 'Fill volume over the site', value: raise * v.area * 4046.86, unit: 'cu m', digits: 0 },
        { label: 'Peak runoff now', value: q0, unit: 'cu m/s', digits: 2 },
        { label: 'Peak runoff after development', value: q1, unit: 'cu m/s', digits: 2, note: `+${fmt(((q1 - q0) / Math.max(q0, 1e-9)) * 100, 0)}%` },
      ],
      figure: (
        <Figure title="Level section" w={W} h={H} label="Section showing site level, flood level and freeboard">
          <rect x={20} y={y(v.hfl)} width={600} height={190 - y(v.hfl)} fill="rgba(61,95,145,0.15)" />
          <line x1={20} y1={y(v.hfl)} x2={620} y2={y(v.hfl)} stroke={WATER} strokeWidth={1.5} />
          <text x={24} y={y(v.hfl) - 6} style={{ ...lbl, fill: WATER }}>HFL {fmt(v.hfl, 2)}</text>
          <line x1={20} y1={y(v.hfl + v.fb)} x2={620} y2={y(v.hfl + v.fb)} stroke={MUSTARD} strokeDasharray="5 4" />
          <text x={616} y={y(v.hfl + v.fb) - 6} textAnchor="end" style={lbl}>HFL + freeboard {fmt(v.hfl + v.fb, 2)}</text>
          <path d={`M220,${y(v.gl)} L520,${y(v.gl)} L540,200 L200,200 Z`} fill="rgba(11,11,12,0.12)" stroke={INK} />
          {raise > 0 && <rect x={220} y={y(v.gl + raise)} width={300} height={y(v.gl) - y(v.gl + raise)} fill="url(#fp-hatch)" stroke={MUSTARD} />}
          <text x={370} y={y(v.gl) + 18} textAnchor="middle" style={lblInk}>site {fmt(v.gl, 2)}</text>
          <text x={370} y={214} textAnchor="middle" style={{ ...lbl, fill: margin >= v.fb ? GOOD : BAD }}>{margin >= v.fb ? 'clear of flood level with freeboard' : `raise by ${fmt(raise, 2)} m`}</text>
        </Figure>
      ),
      method: 'Level comparison with the highest flood level; rational-method peak runoff before and after development',
      formula: ['margin = ground level - HFL', 'fill = max(0, HFL + freeboard - ground)', 'Q = C i A / 360 (Q m³/s, i mm/h, A ha)'],
      sources: [formulaSource('Rational method; level screening')],
      assumptions: ['A screening aid, not a flood risk assessment.', 'Raising a site pushes water onto neighbours; check the effect on surrounding drainage.', 'Flag thresholds (200 m, doubling of runoff) are screening choices; adjust to the local context.'],
    };
  },
});
