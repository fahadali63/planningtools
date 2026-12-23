// Writes public/boundaries/*.json (provinces, districts, tehsils) for FPro GIS from geoBoundaries, and src/data/gibs.json (NASA colour tables).
// Needs the internet once: node scripts/build-boundaries.mjs
import { union } from '@turf/union';
import { difference } from '@turf/difference';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const B = 'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/PAK', G = 'https://gibs.earthdata.nasa.gov/colormaps/v1.3', out = new URL('../public/boundaries/', import.meta.url); mkdirSync(out, { recursive: true });
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r; }, load = async (l) => (await (await get(`${B}/ADM${l}/geoBoundaries-PAK-ADM${l}_simplified.geojson`)).json()).features;
const round = (r) => { const o = []; for (const [x, y] of r) { const p = [+x.toFixed(3), +y.toFixed(3)], q = o[o.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) o.push(p); } if (o.length > 1 && o[0][0] === o[o.length - 1][0] && o[0][1] === o[o.length - 1][1]) o.pop(); return o; };
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const parts = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((p) => p.map(round).filter((r) => r.length > 2 && area(r) > 1e-5)).filter((p) => p.length);
const within = (p, rings) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** Parent of an area: the unit that holds most of the points on a 9 by 9 net inside it. */
const parent = (u, list) => { const v = new Map(); for (const p of u.p) { const xs = p[0].map((q) => q[0]), ys = p[0].map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = area(p[0]); for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const q = [x0 + ((x1 - x0) * i) / 10, y0 + ((y1 - y0) * j) / 10]; if (within(q, p)) { const k = list.findIndex((z) => z.p.some((r) => within(q, r))); if (k >= 0) v.set(k, (v.get(k) ?? 0) + w); } } } const best = [...v].sort((a, b) => b[1] - a[1])[0]; return best ? best[0] : -1; };
const title = (s) => { const t = s.replace(/_/g, ' ').replace(/\s*(Sub-?|SUB-?|TALUKS|Taluka)\s*$/, '').replace(/\s+/g, ' ').trim(); return /[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s(.-])([a-z])/g, (_, a, b) => a + b.toUpperCase()); };
const [a1, a2, a3] = await Promise.all([1, 2, 3].map(load)), unit = (f) => ({ n: title(f.properties.shapeName), p: parts(f.geometry) });
const P = a1.map(unit), D = a2.map(unit), T = a3.map(unit).filter((t) => t.p.length);
const index = JSON.parse(readFileSync(new URL('../public/pakdata/index.json', import.meta.url))), rows = JSON.parse(readFileSync(new URL('../public/pakdata/census_districts.json', import.meta.url))), col = (n) => index.sets.find((s) => s.id === 'census_districts').cols.findIndex((c) => c.name === n), norm = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
const census = new Map(rows.map((r) => [norm(r[col('district')]), r[col('division')]]));
// Names that the two sources spell differently, or that changed. Districts made of several census districts take the division of those.
const SAME = { battagram: 'batagram', qambarshahdadkot: 'kambarshahdadkot', nawabshah: 'shaheedbenazirabad', naushehroferoze: 'naushahroferoze', islamabadcapitalterritory: 'islamabad', karachi: 'karachisouth', kohistan: 'upperkohistan', sheikhpura: 'sheikhupura', southwaziristan: 'southwaziristanlower', qillaabdullah: 'killaabdullah', qillasaifullah: 'killasaifullah', jafarabad: 'jaffarabad', vihari: 'vehari', malakand: 'malakandprotectedarea', chitral: 'lowerchitral' };
// Gilgit-Baltistan is not in the census table; its three divisions are set here.
const GB = { Gilgit: ['Gilgit', 'Ghizer', 'Hunza', 'Nagar'], Diamer: ['Diamer', 'Astore'], Baltistan: ['Skardu', 'Shigar', 'Kharmang', 'Ghanche'] }, gb = new Map(Object.entries(GB).flatMap(([v, l]) => l.map((d) => [d, v])));
// Two Punjab districts are newer than the district map. They are made from their tehsils and taken out of their neighbours.
const turf = (u) => ({ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: u.p.map((p) => p.map((r) => [...r, r[0]])) } }), fc = (...f) => ({ type: 'FeatureCollection', features: f });
for (const [n, list] of [['Chiniot', ['Chiniot', 'Bhawana', 'Lalian']], ['Nankana Sahib', ['Nankana Sahab', 'Shah Kot']]]) {
  const t = T.filter((x) => list.some((l) => norm(l) === norm(x.n))); if (t.length !== list.length) throw new Error(`${n}: found only ${t.map((x) => x.n)}; near names ${T.filter((x) => list.some((l) => norm(x.n).startsWith(norm(l).slice(0, 4)))).map((x) => x.n)}`);
  const all = union(fc(...t.map(turf))), box = (u) => { const q = u.p.flatMap((p) => p[0]); return [Math.min(...q.map((c) => c[0])), Math.min(...q.map((c) => c[1])), Math.max(...q.map((c) => c[0])), Math.max(...q.map((c) => c[1]))]; }, nu = { n, p: parts(all.geometry) }, a = box(nu);
  for (const d of D) { const b = box(d); if (b[0] > a[2] || b[2] < a[0] || b[1] > a[3] || b[3] < a[1]) continue; const g = difference(fc(turf(d), all)); if (g) d.p = parts(g.geometry); } D.push(nu);
}
// Slivers left where two maps do not quite meet: parts under 1% of the unit and under 5 sq km.
const tidy = (u) => { const a = u.p.map((q) => area(q[0])), all = a.reduce((x, y) => x + y, 0); u.p = u.p.filter((_, i) => a[i] > all * 0.01 || a[i] * 10600 > 5); };
D.forEach(tidy); T.forEach(tidy);
D.sort((a, b) => a.n.localeCompare(b.n)); D.forEach((d) => { if (d.n === 'Sheikhpura') d.n = 'Sheikhupura'; if (d.n === 'Vihari') d.n = 'Vehari'; });
const missing = []; for (const d of D) { d.u = parent(d, P); const k = norm(d.n); d.v = census.get(k) ?? census.get(SAME[k] ?? '') ?? gb.get(d.n) ?? ''; if (!d.v) missing.push(`${d.n} (${P[d.u]?.n})`); } for (const t of T) t.u = parent(t, D); const inside = T.filter((t) => t.u >= 0); T.length = 0; T.push(...inside);
const write = (n, v) => { const s = JSON.stringify(v); writeFileSync(new URL(n, out), s); console.log(n, v.length, `${(s.length / 1024).toFixed(0)} KB`); };
const km2 = (u) => Math.round(u.p.reduce((s, p) => s + p.reduce((q, r, i) => q + (i ? -1 : 1) * area(r), 0) * 12392 * Math.cos((p[0][0][1] * Math.PI) / 180), 0));
// Census figures are joined only where the district is still the same one: the two areas may differ by 20% at most.
const size = new Map(rows.map((r) => [r[col('district')], r[col('area_sq_km')]])), byKey = new Map([...size.keys()].map((n) => [norm(n), n]));
for (const d of D) { const n = byKey.get(norm(d.n)) ?? byKey.get(SAME[norm(d.n)] ?? ''); if (n && Math.abs(km2(d) / size.get(n) - 1) < 0.2) d.c = n; }
console.log('census joined:', D.filter((d) => d.c).length, 'of', D.length, '| not:', D.filter((d) => !d.c).map((d) => d.n).join(', '));
console.log("km2:", ["Chiniot", "Nankana Sahib", "Sheikhupura", "Jhang", "Lahore"].map((n) => `${n} ${km2(D.find((d) => d.n === n))}`).join(", "));
console.log('districts in more than one part:', D.filter((d) => d.p.length > 1).map((d) => `${d.n} ${d.p.length}`).join(', '));
write('provinces.json', P); write('districts.json', D); write('tehsils.json', T); console.log('no division:', missing.join(', ') || 'none', '| no parent:', D.filter((d) => d.u < 0).length, T.filter((t) => t.u < 0).map((t) => t.n).join(', ')); console.log('census names:', [...census.keys()].join(' '));

const MAPS = { ndvi: 'MODIS_L3_NDVI', evi: 'MODIS_L3_EVI', lst: 'MODIS_Land_Surface_Temp', soil: 'SMAP_Analyzed_Soil_Moisture', rain: 'MERRA2_Precipitation_Bias_Corrected_Monthly' };
if (process.argv[2]) Object.assign(MAPS, JSON.parse(process.argv[2]));
const tables = {}; for (const [k, f] of Object.entries(MAPS)) { const t = await (await get(`${G}/${f}.xml`)).text(), list = [...t.matchAll(/<ColorMapEntry ([^>]*?)\/?>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map((a) => [a[1], a[2]]))).filter((e) => e.value && e.transparent !== 'true'); tables[k] = list.map((e) => { const [r, g, b] = e.rgb.split(',').map(Number), v = e.value.replace(/[[\]()]/g, '').split(',').map((x) => (/INF/.test(x) ? NaN : Number(x))), lo = Number.isFinite(v[0]) ? v[0] : v[1], hi = Number.isFinite(v[1]) ? v[1] : lo; return [(r << 16) | (g << 8) | b, k === 'rain' && hi <= 1e-6 ? 0 : +((lo + hi) / 2).toPrecision(5)]; }); // NASA gives two neighbouring classes the same colour now and then: those become one value halfway.
  const one = new Map(); for (const [c, v] of tables[k]) one.set(c, [...(one.get(c) ?? []), v]); tables[k] = [...one].map(([c, v]) => { if (v.length > 2 || (v.length === 2 && Math.abs(v[1] - v[0]) > (tables[k].at(-1)[1] - tables[k][0][1]) / 100)) throw new Error(`${k}: one colour stands for distant values`); return [c, +(v.reduce((a, b) => a + b, 0) / v.length).toPrecision(5)]; });
  console.log(k, tables[k].length, tables[k][0], tables[k].at(-1)); }
writeFileSync(new URL('../src/data/gibs.json', import.meta.url), JSON.stringify(tables));
