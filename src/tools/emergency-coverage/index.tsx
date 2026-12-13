import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, MUSTARD, FAINT } from '../../components/Drawing';
import { ruleById } from '../../data/library';
import { citeRule, type Rule } from '../../data/types';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'emergency-coverage', title: 'Emergency service coverage',
  intro: 'How far can a fire or Rescue 1122 station reach within a target response time, and how many stations does a city need to cover its built-up area? Also compares the count with the population-based fire station standard in the National Reference Manual.',
  fields: [
    { key: 'target', label: 'Target response time', unit: 'min', value: '8', group: 'Service' },
    { key: 'speed', label: 'Average travel speed', unit: 'km/h', typical: 'resp_speed', group: 'Service' },
    { key: 'turnout', label: 'Turnout time', unit: 'min', typical: 'resp_turnout', group: 'Service' },
    { key: 'detour', label: 'Road / straight-line distance', unit: 'ratio', typical: 'detour', group: 'Service', min: 1 },
    { key: 'area', label: 'Built-up area to cover', unit: 'sq km', value: '120', group: 'City' },
    { key: 'pop', label: 'Population', unit: 'persons', value: '1500000', group: 'City' },
    { key: 'have', label: 'Existing stations', unit: 'no.', value: '6', group: 'City' },
  ],
  compute: (v) => {
    const std = ruleById('nrm-1986-public-001') as Rule;
    const perPop = (std.value as { population_per_unit: number }).population_per_unit;
    const travel = Math.max(0, v.target - v.turnout);
    const rRoad = (v.speed * travel) / 60;
    const r = rRoad / v.detour;
    const hexArea = (3 * Math.sqrt(3) / 2) * r * r; // hexagon inscribed in the circle: no gaps
    const needArea = Math.ceil(v.area / Math.max(hexArea, 1e-6));
    const needPop = Math.ceil(v.pop / perPop);
    const W = 640, H = 260, k = 90 / Math.max(r, 0.1);
    const hex = (cx: number, cy: number) => Array.from({ length: 6 }, (_, i) => `${cx + r * k * Math.cos((Math.PI / 3) * i)},${cy + r * k * Math.sin((Math.PI / 3) * i)}`).join(' ');
    const centres = [[160, 130], [160 + 1.5 * r * k, 130 + (Math.sqrt(3) / 2) * r * k], [160 + 1.5 * r * k, 130 - (Math.sqrt(3) / 2) * r * k]];
    return {
      results: [
        { label: 'Straight-line reach of one station', value: r, unit: 'km', digits: 2, primary: true },
        { label: 'Stations to cover the area', value: needArea, digits: 0, primary: true, tone: v.have >= needArea ? 'good' : 'bad' },
        { label: 'Stations by population standard', value: needPop, digits: 0, tone: v.have >= needPop ? 'good' : 'bad' },
        { label: 'Shortfall (larger of the two)', value: Math.max(0, Math.max(needArea, needPop) - v.have), digits: 0 },
        { label: 'Area one station covers (no gaps)', value: hexArea, unit: 'sq km', digits: 1 },
        { label: 'Road distance reachable', value: rRoad, unit: 'km', digits: 2 },
      ],
      figure: (
        <Figure title="Station catchments" note="hexagons tile without gaps inside each reach circle" w={W} h={H} label="Hexagonal coverage of fire stations">
          {centres.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r={r * k} fill="none" stroke={FAINT} strokeDasharray="3 3" /><polygon points={hex(x, y)} fill="rgba(110,110,118,0.14)" stroke={INK} strokeWidth={0.75} /><rect x={x - 5} y={y - 5} width={10} height={10} fill={MUSTARD} stroke={INK} /></g>)}
          <line x1={160} y1={130} x2={160 + r * k} y2={130} stroke={INK} /><text x={160 + (r * k) / 2} y={124} textAnchor="middle" style={lblInk}>{fmt(r, 1)} km</text>
          <g transform="translate(430,60)"><text style={lblInk}>{v.target} min target</text><text y={18} style={lbl}>{fmt(travel, 1)} min driving at {v.speed} km/h</text><text y={36} style={lbl}>{needArea} stations for {fmt(v.area, 0)} km²</text><text y={54} style={lbl}>{needPop} stations by population</text><text y={72} style={lbl}>existing {v.have}</text></g>
        </Figure>
      ),
      method: 'Reach radius from response time and speed; hexagonal tiling of catchments; population standard check',
      formula: ['reach = speed x (target - turnout) / detour factor', 'hexagon area = 3√3/2 x r²', 'stations = area / hexagon area', 'by population = population / persons per station'],
      sources: [citeRule(std), formulaSource('Service-area geometry (hexagonal coverage)'), typicalSource('Speed, turnout time and detour factor (Settings)')],
      assumptions: ['Real coverage follows the road network and congestion; check gaps with a network analysis in GIS.', 'The target response time is your choice; Rescue 1122 publishes its own targets.'],
    };
  },
});
