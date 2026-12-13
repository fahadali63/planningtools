import { makeCalc } from '../../components/makeCalc';
import { formulaSource, missingSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, MUSTARD } from '../../components/Drawing';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'seismic', title: 'Seismic base shear (planning check)',
  intro: 'A planning-level check of the earthquake force on a building by the equivalent lateral force method used in the Building Code of Pakistan (Seismic Provisions 2007, based on UBC 97). The seismic zone and its Ca and Cv coefficients are not in the FPro library: read them from the code for your district and soil, and enter them here.',
  fields: [
    { key: 'ca', label: 'Ca (from the code, zone and soil)', unit: '', value: '', group: 'From the Building Code of Pakistan', optional: true },
    { key: 'cv', label: 'Cv (from the code, zone and soil)', unit: '', value: '', group: 'From the Building Code of Pakistan', optional: true },
    { key: 'I', label: 'Importance factor I', unit: '', value: '1', group: 'From the Building Code of Pakistan', help: '1.0 standard, higher for schools and hospitals (see code)' },
    { key: 'R', label: 'Response modification R', unit: '', value: '8.5', group: 'From the Building Code of Pakistan', help: 'Depends on the structural system (see code)', min: 0.1 },
    { key: 'hn', label: 'Building height', unit: 'm', value: '12', group: 'Building', min: 0.1 },
    { key: 'ct', label: 'Ct (period coefficient)', unit: '', value: '0.0731', group: 'Building', help: '0.0731 RC moment frame, 0.0853 steel frame, 0.0488 others (m units)' },
    { key: 'W', label: 'Seismic weight', unit: 'kN', value: '8000', group: 'Building', min: 0.1 },
    { key: 'floors', label: 'Floors', unit: 'no.', value: '4', group: 'Building', min: 1 },
  ],
  compute: (v, raw) => {
    if (!raw.ca || !raw.cv) return { results: [{ label: 'Ca and Cv', value: 'Not in library: enter value' }], sources: [missingSource('Seismic zone, Ca and Cv (Building Code of Pakistan Seismic Provisions 2007)')], method: 'Equivalent lateral force (UBC 97 / BCP 2007)', formula: [], assumptions: [] };
    const T = v.ct * v.hn ** 0.75;
    const cs = Math.min((v.cv * v.I) / (v.R * T), (2.5 * v.ca * v.I) / v.R);
    const csMin = 0.11 * v.ca * v.I;
    const csUsed = Math.max(cs, csMin);
    const V = csUsed * v.W;
    const Ft = T > 0.7 ? Math.min(0.07 * T * V, 0.25 * V) : 0;
    const n = Math.max(1, Math.round(v.floors));
    const hs = Array.from({ length: n }, (_, i) => ((i + 1) * v.hn) / n);
    const sumWh = hs.reduce((a, h) => a + (v.W / n) * h, 0);
    const Fx = hs.map((h, i) => ((V - Ft) * (v.W / n) * h) / sumWh + (i === n - 1 ? Ft : 0));
    const W = 560, H = 300, gx = 200, gy = 270, fh = 230 / n, maxF = Math.max(...Fx);
    return {
      results: [
        { label: 'Design base shear V', value: V, unit: 'kN', digits: 0, primary: true },
        { label: 'Base shear coefficient', value: csUsed, unit: 'x W', digits: 3, primary: true },
        { label: 'Fundamental period T', value: T, unit: 's', digits: 2 },
        { label: 'Top force Ft (whiplash)', value: Ft, unit: 'kN', digits: 0 },
        ...Fx.map((f, i) => ({ label: `Force at floor ${i + 1}`, value: f, unit: 'kN', digits: 0 })).reverse(),
      ],
      figure: (
        <Figure title="Storey forces" note="equal floor weights assumed" w={W} h={H} label="Building elevation with lateral forces at each floor">
          <line x1={40} y1={gy} x2={W - 40} y2={gy} stroke={INK} />
          <rect x={gx} y={gy - n * fh} width={90} height={n * fh} fill="rgba(110,110,118,0.14)" stroke={INK} />
          {Fx.map((f, i) => { const y = gy - (i + 1) * fh; const len = (f / maxF) * 150; return <g key={i}><line x1={gx} y1={y} x2={gx + 90} y2={y} stroke={INK} strokeWidth={0.5} /><line x1={gx - len - 8} y1={y} x2={gx - 8} y2={y} stroke={MUSTARD} strokeWidth={3} /><path d={`M${gx - 8},${y} l-8,-5 l0,10 z`} fill={MUSTARD} /><text x={gx - len - 14} y={y + 4} textAnchor="end" style={lbl}>{fmt(f, 0)} kN</text></g>; })}
          <text x={gx + 100} y={gy - 4} style={lblInk}>V = {fmt(V, 0)} kN</text>
        </Figure>
      ),
      method: 'Equivalent lateral force procedure (UBC 97 §1630.2, adopted by BCP Seismic Provisions 2007)',
      formula: ['T = Ct x hn^(3/4)', 'V = Cv I W / (R T), not more than 2.5 Ca I W / R, not less than 0.11 Ca I W', 'Ft = 0.07 T V (T > 0.7 s), max 0.25 V', 'Fx = (V - Ft) wx hx / sum(w h)'],
      sources: [formulaSource('UBC 1997 / Building Code of Pakistan Seismic Provisions 2007, equivalent lateral force'), missingSource('Zone factor, Ca, Cv, I and R values: take from the code')],
      assumptions: ['Planning check only. Structural design must be done by a registered engineer.', 'Near-source factors (zone 4) and irregularities are not included.', 'Floor weights are taken as equal.'],
    };
  },
});
