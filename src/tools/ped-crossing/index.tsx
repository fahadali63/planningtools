import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, Person, CarElev, lbl, lblInk, INK, MUSTARD, FAINT } from '../../components/Drawing';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'ped-crossing', title: 'Pedestrian crossing check',
  intro: 'Does a mid-block or junction location need a controlled pedestrian crossing? Count pedestrians crossing and vehicles passing in the four busiest hours; the PV² test compares them with a warrant. The tool also gives the walk time a signal must allow and whether a refuge island is needed.',
  fields: [
    { key: 'p', label: 'Pedestrians crossing (avg of 4 busiest hours)', unit: 'per hour', value: '600', group: 'Counts' },
    { key: 'veh', label: 'Vehicles (avg of 4 busiest hours, both directions)', unit: 'per hour', value: '1500', group: 'Counts' },
    { key: 'width', label: 'Carriageway width to cross', unit: 'm', value: '14', group: 'Road', min: 1 },
    { key: 'speed', label: 'Pedestrian walking speed', unit: 'm/s', value: '1.0', group: 'Road', help: '1.0 to 1.2; use 0.9 near schools and hospitals', min: 0.1 },
    { key: 'warrant', label: 'PV² warrant', unit: 'PV²', typical: 'pv2_warrant', group: 'Road' },
  ],
  compute: (v) => {
    const pv2 = v.p * v.veh * v.veh;
    const ratio = pv2 / v.warrant;
    const walk = v.width / v.speed + 3; // + start-up time
    const refuge = v.width > 12;
    const W = 640, H = 200, k = 420 / v.width;
    return {
      results: [
        { label: 'PV²', value: pv2, digits: 0, primary: true, note: `${fmt(ratio, 2)} x the warrant` },
        { label: 'Controlled crossing warranted', value: ratio >= 1 ? 'Yes' : 'Not on volume alone', primary: true, tone: ratio >= 1 ? 'bad' : 'good' },
        { label: 'Pedestrian green + clearance needed', value: walk, unit: 's', digits: 0 },
        { label: 'Refuge island', value: refuge ? 'Recommended (crossing over 12 m)' : 'Not needed' },
      ],
      figure: (
        <Figure title="Crossing" note={`${fmt(v.width, 1)} m at ${v.speed} m/s`} w={W} h={H} label="Plan of the crossing">
          <rect x={110} y={60} width={v.width * k} height={90} fill={FAINT} />
          {Array.from({ length: Math.floor((v.width * k) / 18) }, (_, i) => <rect key={i} x={114 + i * 18} y={82} width={10} height={46} fill="#fff" stroke={INK} strokeWidth={0.5} />)}
          {refuge && <rect x={110 + (v.width * k) / 2 - 12} y={70} width={24} height={70} fill="rgba(110,110,118,0.4)" stroke={INK} />}
          <Person x={96} y={140} h={30} /><CarElev x={110 + v.width * k * 0.75} y={60} w={50} />
          <text x={110} y={176} style={lblInk}>walk {fmt(walk, 0)} s</text>
          <text x={110 + v.width * k} y={176} textAnchor="end" style={lbl}>PV² {fmt(ratio, 2)} x warrant</text>
          <line x1={110} y1={160} x2={110 + Math.min(1, ratio) * v.width * k} y2={160} stroke={MUSTARD} strokeWidth={4} />
        </Figure>
      ),
      method: 'PV² warrant for pedestrian crossings (IRC:103 / UK practice) and crossing time',
      formula: ['PV² = P x V², with P and V the averages of the four busiest hours', 'walk time = width / walking speed + 3 s start-up'],
      sources: [formulaSource('PV² method (IRC:103-2012, after UK DoT); crossing time'), typicalSource('PV² warrant threshold 2 x 10^8 (Settings)')],
      assumptions: ['PV² is a screening test; crash history, school and hospital frontage and speed also justify a crossing.', 'Use counts on a normal weekday.'],
    };
  },
});
