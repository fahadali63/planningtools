import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, MUSTARD, FAINT } from '../../components/Drawing';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'transit-coverage', title: 'Transit coverage',
  intro: 'How much of an area and its people live within walking distance of a bus, BRT or metro stop? Enter the route length, stop spacing and the area served; the tool works out the catchment, coverage share and route capacity against demand.',
  fields: [
    { key: 'route', label: 'Route length', unit: 'km', value: '27', group: 'Route' },
    { key: 'spacing', label: 'Average stop spacing', unit: 'm', value: '1000', group: 'Route', min: 50 },
    { key: 'walk', label: 'Walking catchment radius', unit: 'm', typical: 'transit_walk_m', group: 'Route', min: 50 },
    { key: 'headway', label: 'Headway (time between buses)', unit: 'min', value: '5', group: 'Service', min: 0.5 },
    { key: 'cap', label: 'Vehicle capacity', unit: 'passengers', value: '150', group: 'Service' },
    { key: 'area', label: 'Area served', unit: 'sq km', value: '60', group: 'Area', min: 0.01 },
    { key: 'density', label: 'Population density', unit: 'persons/sq km', value: '15000', group: 'Area' },
    { key: 'demand', label: 'Peak direction demand', unit: 'pax/hour', value: '4000', group: 'Area' },
  ],
  compute: (v) => {
    const stops = Math.floor((v.route * 1000) / v.spacing) + 1;
    const r = v.walk / 1000, s = v.spacing / 1000;
    // union of circles along a line: strip 2r wide where circles overlap; approx. per stop area = min(πr², 2r·s) + end caps
    const perStop = s < 2 * r ? 2 * r * s * (Math.PI / 4 + (1 - Math.PI / 4) * (1 - s / (2 * r))) : Math.PI * r * r;
    const catchment = Math.min(v.area, perStop * (stops - 1) + Math.PI * r * r);
    const covered = catchment / v.area;
    const capacity = (60 / v.headway) * v.cap;
    const W = 640, H = 180, kx = 600 / Math.max(v.route, 0.1), shown = Math.min(stops, 40);
    return {
      results: [
        { label: 'Stops', value: stops, digits: 0, primary: true },
        { label: 'Area within walking distance', value: catchment, unit: `sq km · ${fmt(covered * 100, 0)}% of the area`, digits: 1, primary: true },
        { label: 'People within walking distance', value: catchment * v.density, digits: 0, primary: true },
        { label: 'Line capacity (peak direction)', value: capacity, unit: 'pax/hour', digits: 0, tone: capacity >= v.demand ? 'good' : 'bad', note: `${fmt((v.demand / capacity) * 100, 0)}% of capacity used` },
        { label: 'Average wait (half the headway)', value: v.headway / 2, unit: 'min', digits: 1 },
        { label: 'Buses per hour needed for demand', value: v.demand / v.cap, digits: 1 },
      ],
      figure: (
        <Figure title="Route and stop catchments" note={`${stops} stops, ${v.walk} m walk`} w={W} h={H} label="Route line with stop catchment circles">
          {Array.from({ length: shown }, (_, i) => { const x = 20 + ((i * v.spacing) / 1000) * kx; return x <= 620 ? <circle key={i} cx={x} cy={90} r={r * kx} fill="rgba(110,110,118,0.14)" stroke={FAINT} /> : null; })}
          <line x1={20} y1={90} x2={620} y2={90} stroke={INK} strokeWidth={2} />
          {Array.from({ length: shown }, (_, i) => { const x = 20 + ((i * v.spacing) / 1000) * kx; return x <= 620 ? <rect key={i} x={x - 3} y={87} width={6} height={6} fill={MUSTARD} stroke={INK} strokeWidth={0.5} /> : null; })}
          <text x={20} y={170} style={lbl}>{fmt(v.route, 1)} km route · {fmt(covered * 100, 0)}% of area covered</text>
          <text x={620} y={170} textAnchor="end" style={lblInk}>{fmt(capacity, 0)} pax/h capacity</text>
        </Figure>
      ),
      method: 'Union of circular stop catchments along a line; line capacity = vehicles per hour x capacity',
      formula: ['stops = route / spacing + 1', 'catchment ≈ strip of width 2r where circles overlap, circles where they do not', 'capacity = 60 / headway x vehicle capacity'],
      sources: [formulaSource('Transit catchment and line capacity (TCQSM)'), typicalSource('Walking catchment 400 m (Settings); use 800 m for BRT and metro')],
      assumptions: ['Assumes a straight route and an even population density.', 'Real walk distances follow streets; network catchments are smaller than circles.'],
    };
  },
});
