import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, FAINT, MUSTARD } from '../../components/Drawing';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'evacuation-shelter', title: 'Evacuation and shelter',
  intro: 'Plan a relief camp or shelter for people displaced by a flood or earthquake: covered space, site area, water and latrines, and how long it takes to clear a building or area through its exits.',
  fields: [
    { key: 'people', label: 'People to shelter', unit: 'persons', value: '2000', group: 'Shelter' },
    { key: 'days', label: 'Expected stay', unit: 'days', value: '30', group: 'Shelter' },
    { key: 'cov', label: 'Covered space per person', unit: 'sq m', typical: 'shelter_covered_m2', group: 'Shelter' },
    { key: 'site', label: 'Site area per person', unit: 'sq m', typical: 'shelter_site_m2', group: 'Shelter' },
    { key: 'water', label: 'Water per person', unit: 'L/day', typical: 'shelter_water', group: 'Shelter' },
    { key: 'lat', label: 'Persons per latrine', unit: 'persons', typical: 'shelter_latrine', group: 'Shelter', min: 1 },
    { key: 'occ', label: 'People inside building / area', unit: 'persons', value: '800', group: 'Evacuation' },
    { key: 'exits', label: 'Total exit width', unit: 'm', value: '6', group: 'Evacuation', min: 0.1 },
    { key: 'dist', label: 'Longest walk to an exit', unit: 'm', value: '60', group: 'Evacuation' },
    { key: 'flow', label: 'Specific flow', unit: 'p/m/s', typical: 'exit_flow', group: 'Evacuation', min: 0.01 },
    { key: 'speed', label: 'Walking speed', unit: 'm/s', typical: 'walk_speed', group: 'Evacuation', min: 0.01 },
  ],
  compute: (v) => {
    const siteHa = (v.people * v.site) / 10000;
    const tents = Math.ceil((v.people * v.cov) / 16); // family tent ~16 sq m
    const tFlow = v.occ / (v.flow * v.exits), tWalk = v.dist / v.speed;
    const tEvac = tFlow + tWalk;
    const side = Math.sqrt(siteHa * 10000);
    const W = 640, H = 240;
    const k = 180 / side;
    const blocks = Math.max(1, Math.round(v.people / 500));
    const cols = Math.ceil(Math.sqrt(blocks)), rows = Math.ceil(blocks / cols);
    return {
      results: [
        { label: 'Camp site area', value: siteHa, unit: `ha · ${fmt(siteHa * 2.471, 1)} acres`, digits: 2, primary: true },
        { label: 'Covered shelter area', value: v.people * v.cov, unit: 'sq m', digits: 0, primary: true, note: `About ${tents} family tents of 16 sq m` },
        { label: 'Water per day', value: (v.people * v.water) / 1000, unit: 'cu m/day', digits: 1, note: `${fmt((v.people * v.water * v.days) / 1000, 0)} cu m over the stay` },
        { label: 'Latrines', value: Math.ceil(v.people / v.lat), digits: 0 },
        { label: 'Evacuation time', value: tEvac / 60, unit: 'min', digits: 1, primary: true, note: `queuing ${fmt(tFlow / 60, 1)} min + walking ${fmt(tWalk / 60, 1)} min` },
        { label: 'Exit width for a 2.5-minute clearance', value: v.occ / (v.flow * 150), unit: 'm', digits: 1 },
      ],
      figure: (
        <Figure title="Camp site" note={`${fmt(side, 0)} m square, ${blocks} blocks of about 500 people`} w={W} h={H} label="Plan of the camp site divided into blocks">
          <rect x={40} y={30} width={side * k} height={side * k} fill={FAINT} stroke={INK} />
          {Array.from({ length: blocks }, (_, i) => { const bw = (side * k - 10 * (cols + 1)) / cols, bh = (side * k - 10 * (rows + 1)) / rows; return <rect key={i} x={40 + 10 + (i % cols) * (bw + 10)} y={30 + 10 + Math.floor(i / cols) * (bh + 10)} width={bw} height={bh} fill="#fff" stroke={INK} strokeWidth={0.5} />; })}
          <g transform={`translate(${70 + side * k},40)`}>
            <text style={lblInk}>{fmt(v.people, 0)} people</text>
            <text y={18} style={lbl}>{fmt(siteHa, 2)} ha site</text>
            <text y={36} style={lbl}>{Math.ceil(v.people / v.lat)} latrines</text>
            <text y={54} style={lbl}>{fmt((v.people * v.water) / 1000, 1)} m³ water / day</text>
            <rect y={80} width={Math.min(320, tEvac / 2)} height={12} fill={MUSTARD} />
            <text y={110} style={lbl}>evacuation {fmt(tEvac / 60, 1)} min</text>
          </g>
        </Figure>
      ),
      method: 'Per-person humanitarian space and service standards; evacuation time = queuing at exits + walking',
      formula: ['site = people x area per person', 'evacuation time = people / (specific flow x exit width) + distance / speed'],
      sources: [typicalSource('Space, water and latrine values after the Sphere Handbook (2018); verify with PDMA guidance'), formulaSource('Hydraulic evacuation model (Fruin / SFPE flow)')],
      assumptions: ['Sphere values are minimum humanitarian standards, not Pakistani regulations.', 'Evacuation assumes all exits are used evenly and people start moving at once.'],
    };
  },
});
