import { makeCalc } from '../../components/makeCalc';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK } from '../../components/Drawing';
import { fmt } from '../../lib/format';

// US EPA AQI breakpoints (2024 PM2.5 revision). [Clow, Chigh, Ilow, Ihigh]
const PM25: number[][] = [[0, 9, 0, 50], [9.1, 35.4, 51, 100], [35.5, 55.4, 101, 150], [55.5, 125.4, 151, 200], [125.5, 225.4, 201, 300], [225.5, 325.4, 301, 500]];
const PM10: number[][] = [[0, 54, 0, 50], [55, 154, 51, 100], [155, 254, 101, 150], [255, 354, 151, 200], [355, 424, 201, 300], [425, 604, 301, 500]];
const NO2: number[][] = [[0, 53, 0, 50], [54, 100, 51, 100], [101, 360, 101, 150], [361, 649, 151, 200], [650, 1249, 201, 300], [1250, 2049, 301, 500]];
const O3: number[][] = [[0, 54, 0, 50], [55, 70, 51, 100], [71, 85, 101, 150], [86, 105, 151, 200], [106, 200, 201, 300]];
const BANDS = [[50, 'Good', '#6fbf73'], [100, 'Moderate', '#f2d94e'], [150, 'Unhealthy for sensitive groups', '#f2a33a'], [200, 'Unhealthy', '#e0402e'], [300, 'Very unhealthy', '#8e4fa3'], [500, 'Hazardous', '#7a1f2b']] as const;

export function subIndex(c: number, table: number[][], trunc: number) {
  const x = Math.floor(c * 10 ** trunc) / 10 ** trunc;
  const row = table.find((r) => x >= r[0] && x <= r[1]) ?? (x > table[table.length - 1][1] ? table[table.length - 1] : null);
  if (!row) return null;
  return Math.round(((row[3] - row[2]) / (row[1] - row[0])) * (Math.min(x, row[1]) - row[0]) + row[2]);
}
const band = (a: number) => BANDS.find((b) => a <= b[0]) ?? BANDS[BANDS.length - 1];

export default makeCalc({
  id: 'air-quality', title: 'Air Quality Index',
  intro: 'Turn pollutant readings from a monitor or a published bulletin into an Air Quality Index, find the pollutant that drives it, and see the health band. Useful for smog-season planning notes and school or event advisories.',
  fields: [
    { key: 'pm25', label: 'PM2.5 (24-hour average)', unit: 'µg/m³', value: '180' },
    { key: 'pm10', label: 'PM10 (24-hour average)', unit: 'µg/m³', value: '260' },
    { key: 'no2', label: 'NO2 (1-hour)', unit: 'ppb', value: '60' },
    { key: 'o3', label: 'Ozone (8-hour)', unit: 'ppb', value: '40' },
  ],
  compute: (v) => {
    const subs = [['PM2.5', subIndex(v.pm25, PM25, 1)], ['PM10', subIndex(v.pm10, PM10, 0)], ['NO2', subIndex(v.no2, NO2, 0)], ['O3', subIndex(v.o3, O3, 0)]] as [string, number | null][];
    const valid = subs.filter((s) => s[1] !== null) as [string, number][];
    const aqi = Math.max(...valid.map((s) => s[1]));
    const main = valid.find((s) => s[1] === aqi)![0];
    const b = band(aqi);
    const W = 640, H = 120, k = 600 / 500;
    let x0 = 20, prev = 0;
    return {
      results: [
        { label: 'AQI', value: aqi, digits: 0, primary: true, tone: aqi > 150 ? 'bad' : aqi <= 50 ? 'good' : undefined },
        { label: 'Health band', value: b[1], primary: true },
        { label: 'Main pollutant', value: main },
        ...subs.map(([n, s]) => ({ label: `Sub-index ${n}`, value: s ?? '-', digits: 0 })),
        { label: 'PM2.5 vs WHO 24-hour guideline (15 µg/m³)', value: v.pm25 / 15, unit: 'times', digits: 1 },
      ],
      figure: (
        <Figure title="AQI scale" w={W} h={H} label={`AQI ${aqi}, ${b[1]}`}>
          {BANDS.map((bb) => { const w = (bb[0] - prev) * k; const el = <rect key={bb[0]} x={x0} y={30} width={w} height={18} fill={bb[2]} />; x0 += w; prev = bb[0]; return el; })}
          <line x1={20 + Math.min(aqi, 500) * k} y1={20} x2={20 + Math.min(aqi, 500) * k} y2={58} stroke={INK} strokeWidth={2} />
          <text x={20 + Math.min(aqi, 500) * k} y={14} textAnchor="middle" style={lblInk}>{aqi}</text>
          {[0, 50, 100, 150, 200, 300, 500].map((t) => <text key={t} x={20 + t * k} y={72} textAnchor="middle" style={lbl}>{t}</text>)}
          <text x={20} y={100} style={lbl}>{b[1]} · driven by {main} · {fmt(v.pm25 / 15, 1)}x WHO PM2.5 guideline</text>
        </Figure>
      ),
      method: 'US EPA Air Quality Index: piecewise linear interpolation between concentration breakpoints; overall AQI is the highest sub-index',
      formula: ['I = (I_high - I_low) / (C_high - C_low) x (C - C_low) + I_low', 'AQI = max(sub-indices)'],
      sources: [formulaSource('US EPA Technical Assistance Document for the AQI (2024, PM2.5 breakpoints revised)')],
      assumptions: ['Averaging periods must match: PM 24-hour, NO2 1-hour, ozone 8-hour.', 'The Punjab EPA publishes its own AQI; values can differ slightly from the US EPA scale.', 'WHO 2021 guideline for 24-hour PM2.5 is 15 µg/m³.'],
    };
  },
});
