// Geometry and GIS helpers. Pure functions, no DOM, so they run in tests and the browser.
// Formulas: spherical polygon area (Chamberlain & Duquette 2007, as used by Turf/Mapbox),
// haversine length, Transverse Mercator (UTM, Snyder 1987 series), shoelace on projected metres.

export type LngLat = [number, number];
export interface Feature {
  name: string;
  type: 'Point' | 'LineString' | 'Polygon';
  coords: LngLat[] | LngLat[][]; // Point: [pt]; Line: pts; Polygon: rings
  props: Record<string, string | number>;
}

const R = 6378137; // WGS84 equatorial radius, m
const rad = (d: number) => (d * Math.PI) / 180;

/** Geodesic area of one ring in m² (always positive). */
export function ringArea(ring: LngLat[]): number {
  const n = ring.length;
  if (n < 3) return 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[(i + 1) % n];
    total += rad(lon2 - lon1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
  }
  return Math.abs((total * R * R) / 2);
}

/** Polygon area: outer ring minus holes, m². */
export function polygonArea(rings: LngLat[][]): number {
  if (!rings.length) return 0;
  return Math.max(0, ringArea(rings[0]) - rings.slice(1).reduce((s, r) => s + ringArea(r), 0));
}

/** Great-circle distance in metres. */
export function haversine(a: LngLat, b: LngLat): number {
  const dLat = rad(b[1] - a[1]), dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}

export function lineLength(pts: LngLat[]): number {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += haversine(pts[i - 1], pts[i]);
  return s;
}

export function featureArea(f: Feature): number { return f.type === 'Polygon' ? polygonArea(f.coords as LngLat[][]) : 0; }
export function featureLength(f: Feature): number {
  if (f.type === 'LineString') return lineLength(f.coords as LngLat[]);
  if (f.type === 'Polygon') { const r = (f.coords as LngLat[][])[0]; return lineLength([...r, r[0]]); }
  return 0;
}

// ---------------------------------------------------------------- parsing
const tagText = (xml: string, tag: string) => {
  const m = xml.match(new RegExp(`<(?:\\w+:)?${tag}[^>]*>([\\s\\S]*?)</(?:\\w+:)?${tag}>`, 'i'));
  return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : '';
};
const parseCoordText = (t: string): LngLat[] =>
  t.trim().split(/\s+/).map((c) => c.split(',').map(Number)).filter((c) => c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])).map((c) => [c[0], c[1]] as LngLat);

/** KML text to features (Placemarks with Point, LineString, Polygon; MultiGeometry is split). */
export function parseKML(xml: string): Feature[] {
  const out: Feature[] = [];
  const placemarks = xml.match(/<(?:\w+:)?Placemark[\s\S]*?<\/(?:\w+:)?Placemark>/gi) ?? [];
  placemarks.forEach((pm, i) => {
    const name = tagText(pm.replace(/<(?:\w+:)?(Polygon|LineString|Point|MultiGeometry)[\s\S]*$/i, ''), 'name') || `Feature ${i + 1}`;
    const props: Record<string, string | number> = {};
    for (const m of pm.matchAll(/<(?:\w+:)?(?:Data|SimpleData)[^>]*name="([^"]+)"[^>]*>([\s\S]*?)<\/(?:\w+:)?(?:Data|SimpleData)>/gi)) {
      const v = m[2].includes('<value>') ? tagText(m[2], 'value') : m[2].trim();
      props[m[1]] = Number.isFinite(Number(v)) && v !== '' ? Number(v) : v;
    }
    for (const poly of pm.match(/<(?:\w+:)?Polygon[\s\S]*?<\/(?:\w+:)?Polygon>/gi) ?? []) {
      const outer = parseCoordText(tagText(tagText(poly, 'outerBoundaryIs'), 'coordinates'));
      const holes = (poly.match(/<(?:\w+:)?innerBoundaryIs[\s\S]*?<\/(?:\w+:)?innerBoundaryIs>/gi) ?? []).map((h) => parseCoordText(tagText(h, 'coordinates')));
      if (outer.length >= 3) out.push({ name, type: 'Polygon', coords: [openRing(outer), ...holes.map(openRing)], props });
    }
    for (const ls of pm.match(/<(?:\w+:)?LineString[\s\S]*?<\/(?:\w+:)?LineString>/gi) ?? []) {
      const pts = parseCoordText(tagText(ls, 'coordinates'));
      if (pts.length >= 2) out.push({ name, type: 'LineString', coords: pts, props });
    }
    for (const pt of pm.match(/<(?:\w+:)?Point[\s\S]*?<\/(?:\w+:)?Point>/gi) ?? []) {
      const pts = parseCoordText(tagText(pt, 'coordinates'));
      if (pts.length) out.push({ name, type: 'Point', coords: [pts[0]], props });
    }
  });
  return out;
}

const openRing = (r: LngLat[]) => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r);

/** GeoJSON (FeatureCollection, Feature or geometry) to features. Multi* types are split. */
export function parseGeoJSON(text: string): Feature[] {
  const j = JSON.parse(text);
  const feats = j.type === 'FeatureCollection' ? j.features : j.type === 'Feature' ? [j] : [{ type: 'Feature', geometry: j, properties: {} }];
  const out: Feature[] = [];
  feats.forEach((f: { geometry: { type: string; coordinates: unknown }; properties?: Record<string, unknown> }, i: number) => {
    if (!f.geometry) return;
    const props = Object.fromEntries(Object.entries(f.properties ?? {}).filter(([, v]) => typeof v === 'string' || typeof v === 'number')) as Record<string, string | number>;
    const name = String(props.name ?? props.Name ?? props.NAME ?? `Feature ${i + 1}`);
    const g = f.geometry; const c = g.coordinates as never;
    const add = (type: Feature['type'], coords: Feature['coords']) => out.push({ name, type, coords, props });
    const xy = (p: number[]) => [p[0], p[1]] as LngLat;
    if (g.type === 'Point') add('Point', [xy(c)]);
    if (g.type === 'MultiPoint') (c as number[][]).forEach((p) => add('Point', [xy(p)]));
    if (g.type === 'LineString') add('LineString', (c as number[][]).map(xy));
    if (g.type === 'MultiLineString') (c as number[][][]).forEach((l) => add('LineString', l.map(xy)));
    if (g.type === 'Polygon') add('Polygon', (c as number[][][]).map((r) => openRing(r.map(xy))));
    if (g.type === 'MultiPolygon') (c as number[][][][]).forEach((p) => add('Polygon', p.map((r) => openRing(r.map(xy)))));
  });
  return out;
}

/** CSV with lat/lon columns (any header containing lat / lon|lng|long) to points. */
export function parseCSVPoints(text: string): Feature[] {
  const lines = text.trim().split(/\r?\n/);
  const head = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const la = head.findIndex((h) => h.startsWith('lat') || h === 'y');
  const lo = head.findIndex((h) => /^(lon|lng|long)/.test(h) || h === 'x');
  if (la < 0 || lo < 0) throw new Error('CSV needs latitude and longitude columns (lat, lon).');
  return lines.slice(1).filter((l) => l.trim()).map((l, i) => {
    const cells = l.split(',');
    const props: Record<string, string | number> = {};
    head.forEach((h, k) => { const v = (cells[k] ?? '').trim(); props[h] = v !== '' && Number.isFinite(Number(v)) ? Number(v) : v; });
    return { name: String(props.name ?? `Point ${i + 1}`), type: 'Point' as const, coords: [[Number(cells[lo]), Number(cells[la])] as LngLat], props };
  }).filter((f) => Number.isFinite(f.coords[0][0]) && Number.isFinite(f.coords[0][1]));
}

/** Minimal DXF reader: LWPOLYLINE, POLYLINE/VERTEX, LINE, CIRCLE, POINT and TEXT, with layers. Coordinates stay in drawing units. */
export interface DxfShape { layer: string; type: 'polyline' | 'line' | 'circle' | 'point' | 'text'; closed: boolean; pts: [number, number][]; radius?: number; text?: string }
export function parseDXF(text: string): DxfShape[] {
  const raw = text.split(/\r?\n/);
  const pairs: [number, string][] = [];
  for (let i = 0; i + 1 < raw.length; i += 2) pairs.push([parseInt(raw[i].trim(), 10), raw[i + 1].trim()]);
  const out: DxfShape[] = [];
  let i = pairs.findIndex(([c, v]) => c === 2 && v === 'ENTITIES');
  if (i < 0) i = 0;
  let cur: DxfShape | null = null;
  let polyOpen: DxfShape | null = null;
  let pendingX: number | null = null;
  const push = () => { if (cur && cur.type !== 'polyline') out.push(cur); cur = null; };
  for (; i < pairs.length; i++) {
    const [code, val] = pairs[i];
    if (code === 0) {
      if (cur && (cur as DxfShape).type === 'polyline' && cur !== polyOpen) out.push(cur);
      else push();
      cur = null;
      if (val === 'ENDSEC') break;
      if (val === 'LWPOLYLINE') cur = { layer: '0', type: 'polyline', closed: false, pts: [] };
      else if (val === 'POLYLINE') { polyOpen = { layer: '0', type: 'polyline', closed: false, pts: [] }; cur = polyOpen; }
      else if (val === 'VERTEX' && polyOpen) cur = { layer: polyOpen.layer, type: 'point', closed: false, pts: [] };
      else if (val === 'SEQEND' && polyOpen) { out.push(polyOpen); polyOpen = null; }
      else if (val === 'LINE') cur = { layer: '0', type: 'line', closed: false, pts: [[0, 0], [0, 0]] };
      else if (val === 'CIRCLE') cur = { layer: '0', type: 'circle', closed: true, pts: [[0, 0]] };
      else if (val === 'POINT') cur = { layer: '0', type: 'point', closed: false, pts: [[0, 0]] };
      else if (val === 'TEXT' || val === 'MTEXT') cur = { layer: '0', type: 'text', closed: false, pts: [[0, 0]], text: '' };
      continue;
    }
    if (!cur) continue;
    const c = cur as DxfShape;
    const isVertex = polyOpen && c !== polyOpen && c.type === 'point';
    if (code === 8) c.layer = val;
    if (c.type === 'polyline') {
      if (code === 70) c.closed = (parseInt(val, 10) & 1) === 1;
      if (code === 10) pendingX = parseFloat(val);
      if (code === 20 && pendingX !== null) { c.pts.push([pendingX, parseFloat(val)]); pendingX = null; }
    } else if (isVertex) {
      if (code === 10) pendingX = parseFloat(val);
      if (code === 20 && pendingX !== null && polyOpen) { polyOpen.pts.push([pendingX, parseFloat(val)]); pendingX = null; }
    } else if (c.type === 'line') {
      if (code === 10) c.pts[0][0] = parseFloat(val); if (code === 20) c.pts[0][1] = parseFloat(val);
      if (code === 11) c.pts[1][0] = parseFloat(val); if (code === 21) c.pts[1][1] = parseFloat(val);
    } else {
      if (code === 10) c.pts[0][0] = parseFloat(val); if (code === 20) c.pts[0][1] = parseFloat(val);
      if (code === 40 && c.type === 'circle') c.radius = parseFloat(val);
      if ((code === 1 || code === 3) && c.type === 'text') c.text = (c.text ?? '') + val.replace(/\\P/g, ' ');
    }
  }
  return out.filter((s) => s.type !== 'point' || s.pts.length);
}

/** Planar shoelace area for drawing units. */
export function planarArea(pts: [number, number][]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(s) / 2;
}

// ---------------------------------------------------------------- UTM (WGS84) — Snyder (1987) series
const A = 6378137, F = 1 / 298.257223563, K0 = 0.9996;
const E2 = F * (2 - F), EP2 = E2 / (1 - E2);

export function utmZone(lon: number) { return Math.floor((lon + 180) / 6) + 1; }

export function toUTM(lon: number, lat: number, zone = utmZone(lon)) {
  const lon0 = rad((zone - 1) * 6 - 180 + 3);
  const phi = rad(lat), lam = rad(lon);
  const N = A / Math.sqrt(1 - E2 * Math.sin(phi) ** 2);
  const T = Math.tan(phi) ** 2, C = EP2 * Math.cos(phi) ** 2, Aa = Math.cos(phi) * (lam - lon0);
  const M = A * ((1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256) * phi - ((3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * phi) + ((15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * phi) - ((35 * E2 ** 3) / 3072) * Math.sin(6 * phi));
  const x = K0 * N * (Aa + ((1 - T + C) * Aa ** 3) / 6 + ((5 - 18 * T + T ** 2 + 72 * C - 58 * EP2) * Aa ** 5) / 120) + 500000;
  let y = K0 * (M + N * Math.tan(phi) * (Aa ** 2 / 2 + ((5 - T + 9 * C + 4 * C ** 2) * Aa ** 4) / 24 + ((61 - 58 * T + T ** 2 + 600 * C - 330 * EP2) * Aa ** 6) / 720));
  if (lat < 0) y += 10000000;
  return { easting: x, northing: y, zone, hemisphere: lat < 0 ? 'S' : 'N' as 'N' | 'S' };
}

export function fromUTM(easting: number, northing: number, zone: number, south = false) {
  const x = easting - 500000, y = south ? northing - 10000000 : northing;
  const lon0 = rad((zone - 1) * 6 - 180 + 3);
  const M = y / K0;
  const mu = M / (A * (1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const phi1 = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) + ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const N1 = A / Math.sqrt(1 - E2 * Math.sin(phi1) ** 2), T1 = Math.tan(phi1) ** 2, C1 = EP2 * Math.cos(phi1) ** 2;
  const R1 = (A * (1 - E2)) / (1 - E2 * Math.sin(phi1) ** 2) ** 1.5, D = x / (N1 * K0);
  const lat = phi1 - ((N1 * Math.tan(phi1)) / R1) * (D ** 2 / 2 - ((5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * EP2) * D ** 4) / 24 + ((61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * EP2 - 3 * C1 ** 2) * D ** 6) / 720);
  const lon = lon0 + (D - ((1 + 2 * T1 + C1) * D ** 3) / 6 + ((5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * EP2 + 24 * T1 ** 2) * D ** 5) / 120) / Math.cos(phi1);
  return { lon: (lon * 180) / Math.PI, lat: (lat * 180) / Math.PI };
}

/** Decimal degrees to D° M' S". */
export function toDMS(dd: number, isLat: boolean) {
  const h = isLat ? (dd >= 0 ? 'N' : 'S') : dd >= 0 ? 'E' : 'W';
  const a = Math.abs(dd); const d = Math.floor(a); const mf = (a - d) * 60; const m = Math.floor(mf); const s = (mf - m) * 60;
  return `${d}° ${m}' ${s.toFixed(2)}" ${h}`;
}

/** Local equirectangular projection to metres around a reference latitude (for small-area checks). */
export function project(ll: LngLat, lat0: number, lon0: number): [number, number] {
  return [rad(ll[0] - lon0) * 6371008.8 * Math.cos(rad(lat0)), rad(ll[1] - lat0) * 6371008.8];
}

// ---------------------------------------------------------------- parcel checks (logic of Siddique Akbar's Parcel Analysis Tools)
export interface ParcelCheck { index: number; name: string; areaM2: number; landlocked: boolean; narrow: boolean; ratio: number }

/**
 * Landlocked: none of the parcel's edges lie on the outer boundary of the parcel set
 * (an edge used by exactly one parcel is a boundary edge; parcels must share vertices).
 * Narrow: bounding-box short side / long side below the threshold (default 0.2), as in the original ArcGIS tool.
 */
export function checkParcels(polys: Feature[], ratioThreshold = 0.2, snapDecimals = 7): ParcelCheck[] {
  const key = (p: LngLat) => `${p[0].toFixed(snapDecimals)},${p[1].toFixed(snapDecimals)}`;
  const edgeKey = (a: LngLat, b: LngLat) => { const ka = key(a), kb = key(b); return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`; };
  const count = new Map<string, number>();
  const rings = polys.map((f) => (f.coords as LngLat[][])[0]);
  rings.forEach((r) => r.forEach((p, i) => { const k = edgeKey(p, r[(i + 1) % r.length]); count.set(k, (count.get(k) ?? 0) + 1); }));
  const all = rings.flat();
  const lat0 = all.reduce((s, p) => s + p[1], 0) / Math.max(1, all.length);
  const lon0 = all.reduce((s, p) => s + p[0], 0) / Math.max(1, all.length);
  return polys.map((f, idx) => {
    const r = rings[idx];
    const onBoundary = r.some((p, i) => count.get(edgeKey(p, r[(i + 1) % r.length])) === 1);
    const xy = r.map((p) => project(p, lat0, lon0));
    const w = Math.max(...xy.map((p) => p[0])) - Math.min(...xy.map((p) => p[0]));
    const h = Math.max(...xy.map((p) => p[1])) - Math.min(...xy.map((p) => p[1]));
    const ratio = w > 0 && h > 0 ? Math.min(w, h) / Math.max(w, h) : 1;
    return { index: idx, name: f.name, areaM2: polygonArea(f.coords as LngLat[][]), landlocked: !onBoundary, narrow: ratio < ratioThreshold, ratio };
  });
}

/** Bounding box of features [minLon, minLat, maxLon, maxLat]. */
export function bbox(feats: Feature[]): [number, number, number, number] {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  const visit = (p: LngLat) => { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); };
  feats.forEach((f) => (f.type === 'Polygon' ? (f.coords as LngLat[][]).flat() : (f.coords as LngLat[])).forEach(visit));
  return [a, b, c, d];
}

// ---------------------------------------------------------------- writers
export function toGeoJSON(feats: Feature[]): string {
  return JSON.stringify({
    type: 'FeatureCollection',
    features: feats.map((f) => ({
      type: 'Feature', properties: { name: f.name, ...f.props },
      geometry: f.type === 'Point' ? { type: 'Point', coordinates: (f.coords as LngLat[])[0] }
        : f.type === 'LineString' ? { type: 'LineString', coordinates: f.coords }
        : { type: 'Polygon', coordinates: (f.coords as LngLat[][]).map((r) => [...r, r[0]]) },
    })),
  }, null, 1);
}

export function toKML(feats: Feature[], docName = 'FPro export'): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const cs = (pts: LngLat[]) => pts.map((p) => `${p[0]},${p[1]},0`).join(' ');
  const body = feats.map((f) => {
    const data = Object.entries(f.props).map(([k, v]) => `<Data name="${esc(k)}"><value>${esc(String(v))}</value></Data>`).join('');
    const g = f.type === 'Point' ? `<Point><coordinates>${cs(f.coords as LngLat[])}</coordinates></Point>`
      : f.type === 'LineString' ? `<LineString><coordinates>${cs(f.coords as LngLat[])}</coordinates></LineString>`
      : `<Polygon>${(f.coords as LngLat[][]).map((r, i) => `<${i ? 'innerBoundaryIs' : 'outerBoundaryIs'}><LinearRing><coordinates>${cs([...r, r[0]])}</coordinates></LinearRing></${i ? 'innerBoundaryIs' : 'outerBoundaryIs'}>`).join('')}</Polygon>`;
    return `<Placemark><name>${esc(f.name)}</name>${data ? `<ExtendedData>${data}</ExtendedData>` : ''}${g}</Placemark>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(docName)}</name>\n${body}\n</Document></kml>`;
}

export function toCSV(feats: Feature[]): string {
  const cell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const keys = [...new Set(feats.flatMap((f) => Object.keys(f.props)))];
  const rows = feats.map((f) => {
    const c = f.type === 'Point' ? (f.coords as LngLat[])[0] : null;
    const wkt = f.type === 'Point' ? `POINT (${c![0]} ${c![1]})` : f.type === 'LineString' ? `LINESTRING (${(f.coords as LngLat[]).map((p) => `${p[0]} ${p[1]}`).join(', ')})` : `POLYGON (${(f.coords as LngLat[][]).map((r) => `(${[...r, r[0]].map((p) => `${p[0]} ${p[1]}`).join(', ')})`).join(', ')})`;
    return [cell(f.name), f.type, c ? c[1] : '', c ? c[0] : '', `"${wkt}"`, ...keys.map((k) => cell(String(f.props[k] ?? '')))].join(',');
  });
  return [['name', 'type', 'lat', 'lon', 'wkt', ...keys.map(cell)].join(','), ...rows].join('\n');
}
