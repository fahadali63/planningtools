import { makeCalc } from '../../components/makeCalc';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, GOOD, BAD } from '../../components/Drawing';
import { fmt } from '../../lib/format';

export default makeCalc({
  id: 'heat-green', title: 'Heat and green from satellite values',
  intro: 'Work out NDVI (greenness) and land surface temperature from Landsat 8/9 pixel values read in QGIS or Google Earth Engine. Compare a hot spot with a park, or a scheme before and after development. Constants are the usual Landsat 8/9 Band 10 values from the scene metadata; edit them for your scene.',
  fields: [
    { key: 'red', label: 'Red reflectance (Band 4)', unit: '0-1', value: '0.12', group: 'Pixel values', max: 1 },
    { key: 'nir', label: 'Near-infrared reflectance (Band 5)', unit: '0-1', value: '0.30', group: 'Pixel values', max: 1 },
    { key: 'dn', label: 'Thermal DN (Band 10)', unit: 'DN', value: '30500', group: 'Pixel values' },
    { key: 'ml', label: 'Radiance multiplier ML', unit: '', value: '0.0003342', group: 'Scene constants (MTL file)' },
    { key: 'al', label: 'Radiance add AL', unit: '', value: '0.1', group: 'Scene constants (MTL file)' },
    { key: 'k1', label: 'K1', unit: '', value: '774.8853', group: 'Scene constants (MTL file)' },
    { key: 'k2', label: 'K2', unit: '', value: '1321.0789', group: 'Scene constants (MTL file)' },
  ],
  compute: (v) => {
    if (v.nir + v.red <= 0) return { results: [], sources: [], method: '', formula: [], assumptions: [], error: 'Red + NIR must be above zero.' };
    const ndvi = (v.nir - v.red) / (v.nir + v.red);
    const L = v.ml * v.dn + v.al;
    const bt = v.k2 / Math.log(v.k1 / L + 1) - 273.15;
    const pv = Math.min(1, Math.max(0, ((ndvi - 0.2) / (0.5 - 0.2)) ** 2));
    const e = ndvi < 0.2 ? 0.973 : ndvi > 0.5 ? 0.99 : 0.004 * pv + 0.986;
    const lst = bt / (1 + (10.895e-6 * (bt + 273.15) / 1.4388e-2) * Math.log(e));
    const cls = ndvi < 0 ? 'Water' : ndvi < 0.2 ? 'Built-up / bare' : ndvi < 0.5 ? 'Sparse vegetation' : 'Dense vegetation';
    const W = 640, H = 110, x = 20 + ((ndvi + 1) / 2) * 600;
    return {
      results: [
        { label: 'NDVI', value: ndvi, digits: 3, primary: true, note: cls },
        { label: 'Land surface temperature', value: lst, unit: '°C', digits: 1, primary: true, tone: lst > 45 ? 'bad' : undefined },
        { label: 'Brightness temperature', value: bt, unit: '°C', digits: 1 },
        { label: 'Vegetation fraction', value: pv, digits: 2 },
        { label: 'Emissivity used', value: e, digits: 4 },
        { label: 'Top-of-atmosphere radiance', value: L, unit: 'W/(m² sr µm)', digits: 3 },
      ],
      figure: (
        <Figure title="NDVI scale" w={W} h={H} label={`NDVI ${ndvi.toFixed(2)}`}>
          <defs><linearGradient id="ndvi" x1="0" x2="1"><stop offset="0" stopColor="#3d5f91" /><stop offset="0.5" stopColor="#d9d6cd" /><stop offset="0.6" stopColor="#e8e2b0" /><stop offset="1" stopColor={GOOD} /></linearGradient></defs>
          <rect x={20} y={30} width={600} height={16} fill="url(#ndvi)" />
          <line x1={x} y1={22} x2={x} y2={54} stroke={INK} strokeWidth={2} />
          <text x={x} y={16} textAnchor="middle" style={lblInk}>{fmt(ndvi, 2)}</text>
          {[-1, -0.5, 0, 0.2, 0.5, 1].map((t) => <text key={t} x={20 + ((t + 1) / 2) * 600} y={66} textAnchor="middle" style={lbl}>{t}</text>)}
          <text x={20} y={94} style={{ ...lbl, fill: lst > 45 ? BAD : lbl.fill }}>{cls} · surface {fmt(lst, 1)} °C</text>
        </Figure>
      ),
      method: 'NDVI from red and NIR; LST from Band 10 brightness temperature with NDVI-based emissivity (Sobrino et al. 2004)',
      formula: ['NDVI = (NIR - Red) / (NIR + Red)', 'L = ML x DN + AL; BT = K2 / ln(K1 / L + 1) - 273.15', 'Pv = ((NDVI - 0.2) / 0.3)²; e = 0.004 Pv + 0.986', 'LST = BT / (1 + (λ BT / ρ) ln e), λ = 10.895 µm, ρ = 1.4388e-2 m K'],
      sources: [formulaSource('USGS Landsat 8 Data Users Handbook; Sobrino et al. (2004) NDVI threshold emissivity')],
      assumptions: ['Reflectance must be surface reflectance (Collection 2 Level-2 scaled), not raw DN.', 'Single-channel LST without atmospheric correction can be off by 1 to 3 °C.', 'Surface temperature is not air temperature; roofs and roads run far hotter than the air.'],
    };
  },
});
