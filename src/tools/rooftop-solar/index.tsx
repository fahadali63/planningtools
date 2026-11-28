import { makeCalc } from '../../components/makeCalc';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, Dim, lbl, lblInk, INK, MUSTARD } from '../../components/Drawing';
import { sunPosition } from '../../calc/solar';
import { fmt, fmtRs } from '../../lib/format';

export default makeCalc({
  id: 'rooftop-solar', title: 'Rooftop solar potential',
  intro: 'Estimate how much solar power a roof can carry, what it would produce in a year, the cost, payback and carbon saved. Works for one house or a whole block of roofs (enter the total roof area).',
  fields: [
    { key: 'roof', label: 'Roof area', unit: 'sq ft', value: '1000', group: 'Roof' },
    { key: 'lat', label: 'Latitude', unit: 'deg N', value: '31.5', group: 'Roof', help: 'Sets the best panel tilt' },
    { key: 'usable', label: 'Usable share of roof', unit: '%', typical: 'pv_usable_roof', group: 'Factors', max: 100 },
    { key: 'm2kwp', label: 'Panel area per kWp', unit: 'sq m', typical: 'pv_m2_per_kwp', group: 'Factors', min: 0.1 },
    { key: 'yield', label: 'Specific yield', unit: 'kWh/kWp/yr', typical: 'pv_yield', group: 'Factors' },
    { key: 'cost', label: 'Installed cost', unit: 'Rs/kWp', typical: 'pv_cost_kwp', group: 'Money' },
    { key: 'tariff', label: 'Tariff saved', unit: 'Rs/kWh', typical: 'pv_tariff', group: 'Money' },
    { key: 'co2', label: 'Grid emission factor', unit: 'kg/kWh', typical: 'grid_co2', group: 'Money' },
  ],
  compute: (v) => {
    const m2 = v.roof * 0.09290304 * (v.usable / 100);
    const kwp = m2 / v.m2kwp;
    const kwh = kwp * v.yield;
    const capex = kwp * v.cost, saving = kwh * v.tariff;
    const tilt = Math.round(v.lat * 0.87 + 3.1); // common rule for fixed-tilt optimum
    const noonWinter = sunPosition(v.lat, 74, 2026, 12, 21, 12 * 60, 5).altitude;
    // row spacing so a row does not shade the next at winter noon (panel 2.3 m long)
    const L = 2.3, h = L * Math.sin((tilt * Math.PI) / 180), base = L * Math.cos((tilt * Math.PI) / 180);
    const gap = h / Math.tan((noonWinter * Math.PI) / 180);
    const W = 640, H = 230, k = 70, gx = 80, gy = 180;
    const panel = (x: number) => <g key={x}><line x1={x} y1={gy} x2={x + base * k} y2={gy - h * k} stroke={INK} strokeWidth={4} /><line x1={x + base * k} y1={gy - h * k} x2={x + base * k} y2={gy} stroke={INK} strokeWidth={1} /></g>;
    return {
      results: [
        { label: 'System size', value: kwp, unit: 'kWp', digits: 1, primary: true },
        { label: 'Energy per year', value: kwh, unit: 'kWh', digits: 0, primary: true },
        { label: 'Panels (550 W)', value: Math.floor((kwp * 1000) / 550), digits: 0 },
        { label: 'Installed cost', value: fmtRs(capex) },
        { label: 'Bill saving per year', value: fmtRs(saving) },
        { label: 'Simple payback', value: saving ? capex / saving : null, unit: 'years', digits: 1 },
        { label: 'CO2 avoided per year', value: (kwh * v.co2) / 1000, unit: 'tonnes', digits: 2 },
        { label: 'Suggested tilt (south facing)', value: tilt, unit: 'deg', digits: 0 },
        { label: 'Row gap to avoid winter-noon shading', value: gap, unit: 'm (for 2.3 m panels)', digits: 2 },
      ],
      figure: (
        <Figure title="Panel rows, winter noon" note={`sun ${fmt(noonWinter, 0)}° at noon on 21 December`} w={W} h={H} label="Section of tilted panel rows with the winter noon sun ray">
          <line x1={20} y1={gy} x2={W - 20} y2={gy} stroke={INK} />
          {panel(gx)}{panel(gx + (base + gap) * k)}{panel(gx + 2 * (base + gap) * k)}
          <line x1={gx + base * k} y1={gy - h * k} x2={gx + (base + gap) * k} y2={gy} stroke={MUSTARD} strokeDasharray="5 4" />
          <circle cx={gx + base * k - 60} cy={gy - h * k - 60 * Math.tan((noonWinter * Math.PI) / 180)} r={10} fill={MUSTARD} />
          <Dim x1={gx + base * k} y1={gy + 16} x2={gx + (base + gap) * k} y2={gy + 16} text={`gap ${fmt(gap, 2)} m`} side={-1} offset={20} />
          <text x={gx} y={gy - h * k - 14} style={lblInk}>tilt {tilt}°</text>
          <text x={W - 20} y={H - 8} textAnchor="end" style={lbl}>south to the left</text>
        </Figure>
      ),
      method: 'Roof area to kWp by panel density; annual energy by specific yield; inter-row spacing from winter-noon sun altitude',
      formula: ['kWp = roof area x usable share / area per kWp', 'kWh/year = kWp x specific yield', 'payback = cost / yearly saving', 'row gap = panel height / tan(winter noon altitude)', 'tilt ≈ 0.87 x latitude + 3.1 (rule of thumb)'],
      sources: [formulaSource('PV yield arithmetic; NOAA sun position for row spacing'), typicalSource('Panel density, yield, cost, tariff, emission factor (Settings)')],
      assumptions: ['Specific yield depends on site, shading and dust; use a PVGIS or site study for design.', 'Payback ignores net-metering rules, degradation and financing.', 'Roof must be structurally checked for the panel load.'],
    };
  },
});
