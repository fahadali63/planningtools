import { useState } from 'react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { toUTM, fromUTM, toDMS, utmZone } from '../../calc/geo';
import { download } from '../../components/FileDrop';
import { fmt, num } from '../../lib/format';

export default function Coordinates() {
  const [s, set, reset] = usePersisted('coordinates', { mode: 'geo', lat: '31.5204', lon: '74.3587', e: '', n: '', zone: '43', batch: '' });
  const [batchOut, setBatchOut] = useState('');
  let err: string | null = null;
  let lat = 0, lon = 0, utm: ReturnType<typeof toUTM> | null = null;
  if (s.mode === 'geo') {
    err = validateNumber(s.lat, { min: -80, max: 84 }) || validateNumber(s.lon, { min: -180, max: 180 });
    if (!err) { lat = num(s.lat); lon = num(s.lon); utm = toUTM(lon, lat); }
  } else {
    err = validateNumber(s.e, { min: 100000, max: 900000, label: 'Easting' }) || validateNumber(s.n, { min: 0, label: 'Northing' }) || validateNumber(s.zone, { min: 1, max: 60 });
    if (!err) { const g = fromUTM(num(s.e), num(s.n), num(s.zone)); lat = g.lat; lon = g.lon; utm = toUTM(lon, lat, num(s.zone)); }
  }
  const forced43 = !err ? toUTM(lon, lat, 43) : null, forced42 = !err ? toUTM(lon, lat, 42) : null;

  const runBatch = () => {
    const lines = s.batch.trim().split(/\r?\n/).filter(Boolean);
    const out = ['name,lat,lon,zone,easting,northing'];
    lines.forEach((l, i) => {
      const c = l.split(/[,\t;]/).map((x) => x.trim());
      const nums = c.map(Number);
      const name = Number.isFinite(nums[0]) ? `P${i + 1}` : c.shift() ?? `P${i + 1}`;
      const v = c.map(Number);
      if (v.length < 2 || !v.every(Number.isFinite)) return;
      if (Math.abs(v[0]) <= 90 && Math.abs(v[1]) <= 180) { const u = toUTM(v[1], v[0]); out.push(`${name},${v[0]},${v[1]},${u.zone}${u.hemisphere},${u.easting.toFixed(2)},${u.northing.toFixed(2)}`); }
      else { const z = v[2] ?? num(s.zone); const g = fromUTM(v[0], v[1], z); out.push(`${name},${g.lat.toFixed(7)},${g.lon.toFixed(7)},${z}N,${v[0]},${v[1]}`); }
    });
    setBatchOut(out.join('\n'));
  };

  return (
    <ToolPage id="coordinates" onReset={reset}
      intro="Convert between latitude/longitude (WGS84) and UTM. Most of Pakistan falls in UTM zones 42N and 43N; survey drawings and GIS layers often use one of these. A batch box converts a whole list of points to CSV."
      inputs={<>
        <SelectField label="Convert from" value={s.mode} onChange={(v) => set({ ...s, mode: v })} options={[{ value: 'geo', label: 'Latitude / longitude' }, { value: 'utm', label: 'UTM easting / northing' }]} />
        {s.mode === 'geo' ? (
          <FieldGroup>
            <NumberField label="Latitude" unit="deg" value={s.lat} onChange={(v) => set({ ...s, lat: v })} min={-80} />
            <NumberField label="Longitude" unit="deg" value={s.lon} onChange={(v) => set({ ...s, lon: v })} min={-180} />
          </FieldGroup>
        ) : (
          <FieldGroup>
            <NumberField label="Easting" unit="m" value={s.e} onChange={(v) => set({ ...s, e: v })} />
            <NumberField label="Northing" unit="m" value={s.n} onChange={(v) => set({ ...s, n: v })} />
            <SelectField label="Zone (north)" value={s.zone} onChange={(v) => set({ ...s, zone: v })} options={['41', '42', '43', '44'].map((z) => ({ value: z, label: `${z}N` }))} />
          </FieldGroup>
        )}
        <label className="block">
          <span className="mb-1.5 block text-sm text-navy-950">Batch (one point per line: name, lat, lon or name, easting, northing)</span>
          <textarea value={s.batch} onChange={(e) => set({ ...s, batch: e.target.value })} rows={5} className="w-full rounded-lg border border-navy-950/[0.12] px-3 py-2 font-mono text-xs" placeholder={'BM1, 31.5204, 74.3587\nBM2, 438211, 3487420'} />
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={runBatch} className="h-9 rounded-lg bg-navy-950 px-3 text-sm text-paper">Convert list</button>
          {batchOut && <button type="button" onClick={() => download('fpro-coordinates.csv', batchOut, 'text/csv')} className="h-9 rounded-lg border border-navy-950/[0.1] px-3 text-sm">Download CSV</button>}
        </div>
        {batchOut && <pre className="max-h-48 overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-[11px]">{batchOut}</pre>}
      </>}
      result={<ResultCard title="Coordinates" fileName="fpro-coordinates" error={err}
        inputs={s.mode === 'geo' ? [{ label: 'Latitude', value: s.lat }, { label: 'Longitude', value: s.lon }] : [{ label: 'Easting', value: s.e }, { label: 'Northing', value: s.n }, { label: 'Zone', value: `${s.zone}N` }]}
        results={utm && forced42 && forced43 ? [
          { label: 'Latitude, longitude', value: `${lat.toFixed(7)}, ${lon.toFixed(7)}`, primary: true },
          { label: `UTM zone ${utm.zone}${utm.hemisphere} (natural zone)`, value: `E ${fmt(utm.easting, 2)}  N ${fmt(utm.northing, 2)}`, unit: 'm', primary: true },
          { label: 'In zone 42N', value: `E ${fmt(forced42.easting, 2)}  N ${fmt(forced42.northing, 2)}`, unit: 'm', note: utmZone(lon) !== 42 ? 'Outside its natural zone: larger scale error' : undefined },
          { label: 'In zone 43N', value: `E ${fmt(forced43.easting, 2)}  N ${fmt(forced43.northing, 2)}`, unit: 'm', note: utmZone(lon) !== 43 ? 'Outside its natural zone: larger scale error' : undefined },
          { label: 'Degrees, minutes, seconds', value: `${toDMS(lat, true)}  ${toDMS(lon, false)}` },
        ] : []}
        method="Transverse Mercator (UTM) on the WGS84 ellipsoid, Snyder (1987) series"
        formula={['k0 = 0.9996, false easting 500,000 m, central meridian = zone x 6 - 183', 'zone = floor((lon + 180) / 6) + 1']}
        sources={[formulaSource('Snyder, Map Projections: A Working Manual (USGS 1987)')]}
        assumptions={['WGS84 datum. Old survey sheets in Pakistan may use the Everest 1830 / Kalianpur datum, which differs by up to a few hundred metres; a datum shift is not applied.', 'Accuracy of the series is better than 1 mm within the zone.']}
      />}
    />
  );
}
