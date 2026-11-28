import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, TextField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, North, lbl, lblInk, INK, MUTED, MUSTARD, FAINT } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { sunPosition, shadow, sunTimes, hhmm } from '../../calc/solar';
import { fmt, num } from '../../lib/format';

const d2r = Math.PI / 180;

export default function SunShadow() {
  const [s, set, reset] = usePersisted('sun-shadow', { lat: '31.52', lon: '74.36', tz: '5', date: '2026-12-21', time: '12:00', h: '38', bw: '30', bd: '50' });
  const err = validateNumber(s.lat, { min: -66, max: 66 }) || validateNumber(s.lon, { min: -180, max: 180 }) || validateNumber(s.h, { min: 0.1 }) || validateNumber(s.bw, { min: 1 }) || validateNumber(s.bd, { min: 1 }) || (/^\d{4}-\d{2}-\d{2}$/.test(s.date) ? null : 'Enter the date as YYYY-MM-DD') || (/^\d{1,2}:\d{2}$/.test(s.time) ? null : 'Enter the time as HH:MM');
  const lat = num(s.lat), lon = num(s.lon), tz = num(s.tz), h = num(s.h), bw = num(s.bw), bd = num(s.bd);
  const [Y, M, D] = s.date.split('-').map(Number);
  const [hh, mi] = s.time.split(':').map(Number);
  const minutes = hh * 60 + mi;
  const sun = err ? null : sunPosition(lat, lon, Y, M, D, minutes, tz);
  const sh = sun ? shadow(h, sun.altitude, sun.azimuth) : null;
  const times = err ? null : sunTimes(lat, lon, Y, M, D, tz);
  const hours = err ? [] : Array.from({ length: 13 }, (_, i) => 6 + i).map((t) => ({ t, p: sunPosition(lat, lon, Y, M, D, t * 60, tz) })).filter((x) => x.p.altitude > 0);

  // plan drawing (north up), building centred
  const W = 760, H = 440, cx = W / 2 - 60, cy = H / 2 + 10;
  const maxL = Math.max(bw, bd, ...hours.map((x) => shadow(h, x.p.altitude, x.p.azimuth).length).filter(Number.isFinite).slice(0, 13).map((l) => Math.min(l, h * 6)));
  const k = Math.min(160 / maxL, 3);
  const corners: [number, number][] = [[-bw / 2, -bd / 2], [bw / 2, -bd / 2], [bw / 2, bd / 2], [-bw / 2, bd / 2]];
  const shadowPoly = (L: number, bearing: number) => {
    const dx = L * Math.sin(bearing * d2r), dy = -L * Math.cos(bearing * d2r); // screen y down = south
    const pts = corners.flatMap(([x, y]) => [[x, y], [x + dx, y - -dy]] as [number, number][]);
    // convex hull of building + translated building
    const hull = convexHull(pts);
    return hull.map(([x, y]) => `${cx + x * k},${cy + y * k}`).join(' ');
  };

  return (
    <ToolPage id="sun-shadow" onReset={reset}
      intro="Where is the sun at a given place, date and time, and how long is the shadow of a building? Use it to check shadows on parks, courtyards and neighbouring plots, and to orient buildings and solar panels. The plan shows the shadow at your time and the hourly shadow tips across the day."
      inputs={<>
        <FieldGroup title="Place">
          <NumberField label="Latitude" unit="deg N" value={s.lat} onChange={(v) => set({ ...s, lat: v })} min={-66} />
          <NumberField label="Longitude" unit="deg E" value={s.lon} onChange={(v) => set({ ...s, lon: v })} min={-180} />
          <NumberField label="Time zone" unit="h from UTC" value={s.tz} onChange={(v) => set({ ...s, tz: v })} min={-12} help="Pakistan standard time is UTC+5" />
        </FieldGroup>
        <FieldGroup title="When">
          <TextField label="Date (YYYY-MM-DD)" value={s.date} onChange={(v) => set({ ...s, date: v })} />
          <TextField label="Local time (HH:MM)" value={s.time} onChange={(v) => set({ ...s, time: v })} />
        </FieldGroup>
        <div className="flex flex-wrap gap-2 text-sm">
          {[['Winter solstice', '12-21'], ['Equinox', '03-20'], ['Summer solstice', '06-21']].map(([l, md]) => <button key={l} type="button" onClick={() => set({ ...s, date: `${s.date.slice(0, 4)}-${md}` })} className="h-8 rounded-md border border-navy-950/[0.1] px-3 hover:bg-slate-100">{l}</button>)}
        </div>
        <FieldGroup title="Building">
          <NumberField label="Height" unit="ft" value={s.h} onChange={(v) => set({ ...s, h: v })} />
          <NumberField label="Width (east-west)" unit="ft" value={s.bw} onChange={(v) => set({ ...s, bw: v })} />
          <NumberField label="Depth (north-south)" unit="ft" value={s.bd} onChange={(v) => set({ ...s, bd: v })} />
        </FieldGroup>
      </>}
      result={<>
        {sun && sh && (
          <Figure title="Shadow plan" note={`${s.date} · ${s.time}`} w={W} h={H} label={`Shadow of a ${h} ft building: ${Number.isFinite(sh.length) ? fmt(sh.length, 0) + ' ft' : 'sun below horizon'}`}>
            {hours.map((x) => { const q = shadow(h, x.p.altitude, x.p.azimuth); if (!Number.isFinite(q.length) || q.length > h * 8) return null; return <polygon key={x.t} points={shadowPoly(q.length, q.bearing)} fill="rgba(11,11,12,0.04)" stroke="rgba(11,11,12,0.12)" />; })}
            {sun.altitude > 0 && <polygon points={shadowPoly(Math.min(sh.length, h * 8), sh.bearing)} fill="rgba(11,11,12,0.16)" stroke={INK} strokeWidth={0.75} />}
            <rect x={cx - (bw / 2) * k} y={cy - (bd / 2) * k} width={bw * k} height={bd * k} fill={`url(#fp-hatch)`} stroke={MUSTARD} strokeWidth={1.5} />
            {hours.map((x) => { const q = shadow(h, x.p.altitude, x.p.azimuth); if (!Number.isFinite(q.length) || q.length > h * 8) return null; const tx = cx + q.length * Math.sin(q.bearing * d2r) * k, ty = cy - q.length * Math.cos(q.bearing * d2r) * k; return <g key={x.t}><circle cx={tx} cy={ty} r={2} fill={MUTED} /><text x={tx + 4} y={ty - 4} style={lbl}>{x.t}h</text></g>; })}
            {sun.altitude > 0 && (() => { const sx = cx + 190 * Math.sin(sun.azimuth * d2r), sy = cy - 190 * Math.cos(sun.azimuth * d2r); return <g><line x1={cx} y1={cy} x2={sx} y2={sy} stroke={MUSTARD} strokeDasharray="4 4" /><circle cx={sx} cy={sy} r={9} fill={MUSTARD} /><text x={sx} y={sy - 14} textAnchor="middle" style={lblInk}>sun</text></g>; })()}
            <North x={W - 180} y={50} />
            <g transform={`translate(${W - 190},${H - 150})`}>
              <text style={lblInk}>{sun.altitude > 0 ? `altitude ${fmt(sun.altitude, 1)}°` : 'sun below horizon'}</text>
              <text y={16} style={lbl}>azimuth {fmt(sun.azimuth, 1)}° from north</text>
              <text y={32} style={lbl}>shadow {Number.isFinite(sh.length) ? `${fmt(sh.length, 1)} ft` : '-'}</text>
              <text y={48} style={lbl}>ratio {Number.isFinite(sh.length) ? fmt(sh.length / h, 2) : '-'} x height</text>
              <text y={72} style={lbl}>faint = hourly shadows</text>
            </g>
            <line x1={20} y1={H - 20} x2={20 + 50 * k} y2={H - 20} stroke={INK} strokeWidth={2} /><text x={20} y={H - 28} style={lbl}>50 ft</text>
          </Figure>
        )}
        <ResultCard title="Sun and shadow" fileName="fpro-sun-shadow" error={err}
          inputs={[{ label: 'Location', value: `${s.lat}, ${s.lon} (UTC${tz >= 0 ? '+' : ''}${tz})` }, { label: 'Date and time', value: `${s.date} ${s.time}` }, { label: 'Building', value: `${s.bw} x ${s.bd} ft, ${s.h} ft high` }]}
          results={sun && sh && times ? [
            { label: 'Shadow length', value: Number.isFinite(sh.length) ? sh.length : 'Sun below horizon', unit: Number.isFinite(sh.length) ? 'ft' : '', digits: 1, primary: true },
            { label: 'Sun altitude', value: sun.altitude, unit: 'deg', digits: 1, primary: true },
            { label: 'Sun azimuth (from north)', value: sun.azimuth, unit: 'deg', digits: 1 },
            { label: 'Shadow points towards', value: sh.bearing, unit: 'deg from north', digits: 0 },
            { label: 'Sunrise / solar noon / sunset', value: `${hhmm(times.rise)} / ${hhmm(times.noon)} / ${hhmm(times.set)}` },
            { label: 'Highest sun this day', value: times.maxAlt, unit: 'deg', digits: 1 },
            { label: 'Day length', value: times.rise !== null && times.set !== null ? (times.set - times.rise) / 60 : null, unit: 'h', digits: 1 },
            { label: 'Declination', value: sun.declination, unit: 'deg', digits: 2 },
          ] : []}
          method="NOAA solar position algorithm (Meeus); shadow by trigonometry"
          formula={['altitude = 90 - acos(sin(lat) sin(decl) + cos(lat) cos(decl) cos(hour angle))', 'hour angle = true solar time / 4 - 180, with the equation of time', 'shadow length = height / tan(altitude), pointing away from the sun']}
          sources={[formulaSource('NOAA Solar Calculator / Meeus, Astronomical Algorithms (1991)')]}
          assumptions={['Flat, level ground; no terrain or neighbouring buildings.', 'Clock time is standard time (Pakistan does not use daylight saving at present).', 'Sunrise and sunset use the standard -0.833 degree refraction correction.']}
        />
      </>}
    />
  );
}

function convexHull(p: [number, number][]): [number, number][] {
  const pts = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const q of pts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of pts.reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
