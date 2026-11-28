// Sun position: NOAA Solar Calculator algorithm (Meeus, Astronomical Algorithms). Accurate to about 0.01 degree for 1800-2100.
const d2r = Math.PI / 180, r2d = 180 / Math.PI;

export interface SunPos { altitude: number; azimuth: number; declination: number; eqTimeMin: number }

/** date: Y-M-D, minutes: local clock minutes after midnight, tz: hours east of UTC (Pakistan = 5). Azimuth from north, clockwise. */
export function sunPosition(lat: number, lon: number, y: number, m: number, d: number, minutes: number, tz: number): SunPos {
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  const jdn = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  const jd = jdn - 0.5 + (minutes / 60 - tz) / 24;
  const T = (jd - 2451545) / 36525;
  const L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M * d2r) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M * d2r) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * d2r) * 0.000289;
  const omega = 125.04 - 1934.136 * T;
  const appLong = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * d2r);
  const obliq0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const obliq = obliq0 + 0.00256 * Math.cos(omega * d2r);
  const decl = Math.asin(Math.sin(obliq * d2r) * Math.sin(appLong * d2r)) * r2d;
  const yv = Math.tan((obliq / 2) * d2r) ** 2;
  const eqTime = 4 * r2d * (yv * Math.sin(2 * L0 * d2r) - 2 * e * Math.sin(M * d2r) + 4 * e * yv * Math.sin(M * d2r) * Math.cos(2 * L0 * d2r) - 0.5 * yv * yv * Math.sin(4 * L0 * d2r) - 1.25 * e * e * Math.sin(2 * M * d2r));
  const tst = ((minutes + eqTime + 4 * lon - 60 * tz) % 1440 + 1440) % 1440;
  let ha = tst / 4 - 180;
  if (ha < -180) ha += 360;
  const cosZ = Math.sin(lat * d2r) * Math.sin(decl * d2r) + Math.cos(lat * d2r) * Math.cos(decl * d2r) * Math.cos(ha * d2r);
  const zen = Math.acos(Math.max(-1, Math.min(1, cosZ))) * r2d;
  const den = Math.cos(lat * d2r) * Math.sin(zen * d2r);
  let az: number;
  if (Math.abs(den) < 1e-9) az = lat > 0 ? 180 : 0;
  else {
    const c = Math.max(-1, Math.min(1, (Math.sin(lat * d2r) * Math.cos(zen * d2r) - Math.sin(decl * d2r)) / den));
    az = Math.acos(c) * r2d;
    az = ha > 0 ? (az + 180) % 360 : (540 - az) % 360;
  }
  return { altitude: 90 - zen, azimuth: az, declination: decl, eqTimeMin: eqTime };
}

/** Shadow of a vertical object of height h on flat ground: length and the direction it points (deg from north). */
export function shadow(h: number, altitude: number, azimuth: number) {
  if (altitude <= 0) return { length: Infinity, bearing: (azimuth + 180) % 360 };
  return { length: h / Math.tan(altitude * d2r), bearing: (azimuth + 180) % 360 };
}

/** Sunrise, solar noon and sunset in local minutes (scan at 1 minute). */
export function sunTimes(lat: number, lon: number, y: number, m: number, d: number, tz: number) {
  let rise: number | null = null, set: number | null = null, noon = 0, maxAlt = -90;
  let prev = sunPosition(lat, lon, y, m, d, 0, tz).altitude;
  for (let t = 1; t <= 1440; t++) {
    const alt = sunPosition(lat, lon, y, m, d, t, tz).altitude;
    if (prev <= -0.833 && alt > -0.833 && rise === null) rise = t;
    if (prev > -0.833 && alt <= -0.833) set = t;
    if (alt > maxAlt) { maxAlt = alt; noon = t; }
    prev = alt;
  }
  return { rise, noon, set, maxAlt };
}

export const hhmm = (min: number | null) => (min === null ? '-' : `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(Math.round(min % 60)).padStart(2, '0')}`);
