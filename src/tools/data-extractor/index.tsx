import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Layers } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { dataSource, formulaSource } from '../../components/SourceBadge';
import { NumberField, SelectField } from '../../components/InputField';
import { Pill } from '../../components/ui';
import { LandMap, START, type Area } from '../../components/LandMap';
import { BACKUP, fromBackup, boxKm, contourLines, heights, makeGrid, osm, OSM_LAYERS, sentinel, worldCover, type Scene } from '../../lib/landData';
import { classPicture, classRows, maskOf, picture, save, toMapMaker } from '../../lib/landOutput';
import { LULC, nd, terrain, type Grid } from '../../calc/landcover';
import { writeGeoTiff, writeShapefile } from '../../calc/geoWrite';
import { featureArea, featureLength, toCSV, toGeoJSON, toKML, type Feature } from '../../calc/geo';
import { fmt } from '../../lib/format';

const GRIDS = [
  { id: 'dem', name: 'Ground height (DEM)', note: 'Metres above sea level' }, { id: 'slope', name: 'Slope', note: 'Degrees' }, { id: 'shade', name: 'Hillshade', note: 'Shaded relief' }, { id: 'contours', name: 'Contour lines', note: 'Lines at the interval you set' },
  { id: 'rgb', name: 'Satellite image', note: 'Natural colour, 10 m' }, { id: 'ndvi', name: 'Greenness (NDVI)', note: 'From -1 to 1' }, { id: 'ndbi', name: 'Built-up index (NDBI)', note: 'From -1 to 1' }, { id: 'mndwi', name: 'Water index (MNDWI)', note: 'From -1 to 1' }, { id: 'cover', name: 'Land cover 2021', note: 'ESA WorldCover classes' },
];
type Got = { id: string; name: string } & ({ feats: Feature[] } | { grid: Grid; tif: Uint8Array; url: string; range?: [number, number]; classes?: boolean });
const NOW = new Date();
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ramp = (t: number): [number, number, number, number] => { const s = [[90, 60, 40], [240, 226, 170], [30, 120, 60]], k = Math.min(0.9999, Math.max(0, t)) * 2, i = k | 0, f = k - i; return [0, 1, 2].map((c) => s[i][c] + (s[i + 1][c] - s[i][c]) * f).concat(255) as [number, number, number, number]; };

export default function DataExtractor() {
  const [area, setArea] = useState<Area>(START), [want, setWant] = useState<string[]>(['roads', 'dem']), [step, setStep] = useState('5'), [year, setYear] = useState(String(NOW.getFullYear() - (NOW.getMonth() < 3 ? 1 : 0))), [month, setMonth] = useState('3');
  const [busy, setBusy] = useState<string | null>(null), [bad, setBad] = useState<string[]>([]), [got, setGot] = useState<Got[]>([]), [scenes, setScenes] = useState<Scene[]>([]), [view, setView] = useState('');
  const run = useRef(0), urls = useRef<string[]>([]);
  const clear = () => { urls.current.forEach((u) => URL.revokeObjectURL(u)); urls.current = []; setGot([]); setBad([]); setScenes([]); setView(''); };
  useEffect(() => () => { run.current++; urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  const pick = (a: Area) => { run.current++; setBusy(null); clear(); setArea(a); };
  const [kx, ky] = boxKm(area.box), size = kx * ky, limit = want.includes('buildings') ? 150 : want.some((w) => OSM_LAYERS.some((l) => l.id === w)) ? 2500 : 6400;
  const flip = (id: string) => setWant(want.includes(id) ? want.filter((x) => x !== id) : [...want, id]);
  const sat = want.some((w) => ['rgb', 'ndvi', 'ndbi', 'mndwi'].includes(w)), okStep = +step >= 0.5;

  const go = async () => {
    const me = ++run.current, live = () => run.current === me, say = (t: string) => { if (live()) setBusy(t); }, wrong: string[] = []; clear(); say('Starting');
    const put = (g: Got) => { if (!live()) return; if ('url' in g) urls.current.push(g.url); setGot((x) => [...x, g]); setView((v) => v || g.id); };
    const attempt = async (what: string, f: () => Promise<void>) => { if (!live()) return; try { await f(); } catch (e) { wrong.push(`${what}: ${(e as Error).message}`); if (live()) setBad([...wrong]); } };
    for (const l of OSM_LAYERS.filter((x) => want.includes(x.id))) await attempt(l.name, async () => { const f = await osm(l, area.box, say); if (!f.length) throw new Error('nothing is mapped here on OpenStreetMap.'); put({ id: l.id, name: l.name, feats: f }); });
    const g = makeGrid(area.box, 10), mask = maskOf(area, g);
    const grid = async (id: string, name: string, v: Float32Array, lo: number, hi: number, gr: Grid, m: Uint8Array) => { const d = v.map((x, i) => (m[i] && Number.isFinite(x) ? x : -9999)); put({ id, name, grid: gr, range: [lo, hi], tif: writeGeoTiff(d, gr, { noData: -9999 }), url: await picture(gr, (i) => (d[i] === -9999 ? [0, 0, 0, 0] : id === 'shade' ? [d[i], d[i], d[i], 255] : ramp((d[i] - lo) / (hi - lo || 1)))) }); };
    if (want.some((w) => ['dem', 'slope', 'shade', 'contours'].includes(w))) await attempt('Ground height', async () => {
      const gh = makeGrid(area.box, 30), mh = maskOf(area, gh), z = await heights(gh, say), t = terrain(z, gh), span = (v: Float32Array) => { let a = Infinity, b = -Infinity; v.forEach((x, i) => { if (mh[i]) { a = Math.min(a, x); b = Math.max(b, x); } }); return [a, b] as const; };
      if (want.includes('dem')) await grid('dem', 'Ground height (DEM)', z, ...span(z), gh, mh);
      if (want.includes('slope')) await grid('slope', 'Slope', t.slope, ...span(t.slope), gh, mh);
      if (want.includes('shade')) await grid('shade', 'Hillshade', t.shade, 0, 255, gh, mh);
      if (want.includes('contours')) { const c = contourLines(z, gh, +step); if (!c.length) throw new Error('the ground is flatter than the contour interval. Use a smaller interval.'); put({ id: 'contours', name: 'Contour lines', feats: c }); }
    });
    if (sat) await attempt('Satellite image', async () => {
      const { bands: b, clear: ok, scenes: sc } = await sentinel(g, +year, [+month], say), m = mask.map((x, i) => x & ok[i]); if (live()) setScenes(sc);
      if (want.includes('rgb')) { const d = new Uint8Array(g.w * g.h * 3), s = (v: number) => Math.max(1, Math.min(255, (Math.max(0, v) / 0.3) ** 0.8 * 255)); for (let i = 0; i < m.length; i++) if (m[i]) d.set([s(b.B04[i]), s(b.B03[i]), s(b.B02[i])], i * 3); put({ id: 'rgb', name: 'Satellite image', grid: g, tif: writeGeoTiff(d, g, { bands: 3, noData: 0 }), url: await picture(g, (i) => [d[i * 3], d[i * 3 + 1], d[i * 3 + 2], m[i] ? 255 : 0]) }); }
      for (const [id, name, p, q] of [['ndvi', 'Greenness (NDVI)', b.B08, b.B04], ['ndbi', 'Built-up index (NDBI)', b.B11, b.B08], ['mndwi', 'Water index (MNDWI)', b.B03, b.B11]] as const) if (want.includes(id)) await grid(id, name, p.map((v, i) => nd(v, q[i])), -0.5, 0.9, g, m);
    });
    if (want.includes('cover')) await attempt('Land cover', async () => { const c = (await worldCover(g, 2021, say)).map((v, i) => (mask[i] ? v : 0)); put({ id: 'cover', name: 'Land cover 2021', grid: g, classes: true, tif: writeGeoTiff(c, g, { noData: 0, colors: LULC }), url: await classPicture(c, g) }); });
    if (live()) setBusy(null);
  };

  const cur = got.find((x) => x.id === view), file = (x: Got) => `${(area.name ?? 'FPro').replace(/\W+/g, '_')}_${x.id}`;
  const shownFeats = useMemo(() => (cur && 'feats' in cur ? cur.feats : undefined), [cur]);
  const measure = (f: Feature[]) => { const km = f.filter((x) => x.type === 'LineString').reduce((s, x) => s + featureLength(x), 0) / 1000, ha = f.filter((x) => x.type === 'Polygon').reduce((s, x) => s + featureArea(x), 0) / 10000; return [km && `${fmt(km, 1)} km of lines`, ha && `${fmt(ha, 1)} ha of areas`].filter(Boolean).join(', '); };
  const tile = (x: { id: string; name: string; note: string }) => { const on = want.includes(x.id); return <button key={x.id} type="button" aria-pressed={on} onClick={() => flip(x.id)} className={`flex items-start justify-between gap-2 rounded-2xl border p-3.5 text-left transition-colors ${on ? 'border-coral bg-coral-soft' : 'border-slate-200 bg-white hover:bg-slate-100'}`}><span><b className="block text-sm font-semibold">{x.name}</b><span className="text-[12.5px] text-slate-600">{x.note}</span></span>{on && <Check size={16} className="mt-0.5 shrink-0 text-coral-text" />}</button>; };

  return (
    <ToolPage id="data-extractor"
      intro="Pick an area, tick what you need, and FPro collects it from free public sources as files you can open in QGIS, ArcGIS, AutoCAD Map or Google Earth. This tool needs the internet. OpenStreetMap, Amazon's open data and the ESA service see the area you ask for; your boundary file stays in your browser."
      inputs={<>
        <LandMap area={area} onArea={pick} busy={busy} image={cur && 'url' in cur ? cur.url : null} features={shownFeats} />
        <div><h3 className="mb-2 text-sm font-semibold">From OpenStreetMap</h3><div className="grid gap-2 sm:grid-cols-2">{OSM_LAYERS.map(tile)}</div></div>
        <div><h3 className="mb-2 text-sm font-semibold">Ground, satellite and land cover</h3><div className="grid gap-2 sm:grid-cols-2">{GRIDS.map(tile)}</div></div>
        <div className="grid gap-4 sm:grid-cols-3">
          {want.includes('contours') && <NumberField label="Contour interval" value={step} onChange={setStep} unit="m" min={0.5} max={500} help="The heights are accurate to several metres, so intervals under 5 m are only a guide." />}
          {sat && <><SelectField label="Image year" value={year} onChange={setYear} options={Array.from({ length: NOW.getFullYear() - 2016 }, (_, i) => String(NOW.getFullYear() - i)).map((y) => ({ value: y, label: y }))} /><SelectField label="Image month" value={month} onChange={setMonth} options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} /></>}
        </div>
        {size > limit && <p role="alert" className="text-[13px] text-bad">This area is {fmt(size, 0)} sq km. For what you ticked, stay under {fmt(limit, 0)} sq km.</p>}
        <Pill onClick={go} kind="accent" arrow disabled={!!busy || !want.length || size > limit || (want.includes('contours') && !okStep)}>{busy ? 'Working' : 'Get the data'}</Pill>
      </>}
      result={<>
        {bad.length > 0 && <div role="alert" className="mb-5 rounded-[20px] bg-bad-soft p-4 text-sm text-bad">{bad.map((b) => <p key={b}>{b}</p>)}</div>}
        {got.some((x) => 'feats' in x && fromBackup(x.feats)) && <p className="mb-5 rounded-[20px] bg-slate-100 p-4 text-sm text-slate-600">{BACKUP}</p>}
        {got.length > 0 && <section className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="head-3">Your layers</h2><Pill icon={Layers} disabled={!!busy} onClick={() => toMapMaker(got.flatMap((x) => ('tif' in x ? [{ name: file(x), data: x.tif }] : [])), [...got.flatMap((x) => ('feats' in x ? [{ name: file(x), feats: x.feats }] : [])), ...(area.shape ? [{ name: 'Study_area', feats: area.shape }] : [])], { title: area.name ?? 'Study area', classes: got.flatMap((x) => ('classes' in x && x.classes ? [{ file: file(x), rows: classRows() }] : [])) })}>Make a print map</Pill></div>
          <ul className="mt-4">{got.map((x) => <li key={x.id} className="flex flex-wrap items-center gap-2 border-t border-slate-200 py-3 first:border-0">
            <button type="button" onClick={() => setView(x.id)} aria-pressed={view === x.id} className="min-w-[180px] flex-1 text-left"><b className={`block text-sm font-semibold ${view === x.id ? 'text-coral-text' : ''}`}>{x.name}</b><span className="text-[12.5px] text-slate-600">{'feats' in x ? `${fmt(x.feats.length, 0)} features. ${measure(x.feats)}` : `${x.grid.w} × ${x.grid.h} cells${x.range && !['shade', 'ndvi', 'ndbi', 'mndwi'].includes(x.id) ? `, ${fmt(x.range[0], 1)} to ${fmt(x.range[1], 1)}` : ''}`}{view === x.id ? '. On the map now' : ''}</span></button>
            {'feats' in x ? <>{([['Shapefile', () => save(`${file(x)}.zip`, writeShapefile(x.feats, file(x)), 'application/zip')], ['GeoJSON', () => save(`${file(x)}.geojson`, toGeoJSON(x.feats), 'application/geo+json')], ['KML', () => save(`${file(x)}.kml`, toKML(x.feats, x.name), 'application/vnd.google-earth.kml+xml')], ['CSV', () => save(`${file(x)}.csv`, toCSV(x.feats), 'text/csv')]] as const).map(([l, f]) => <Pill key={l} small kind="secondary" onClick={f}>{l}</Pill>)}</> : <Pill small kind="secondary" icon={Download} onClick={() => save(`${file(x)}.tif`, x.tif, 'image/tiff')}>GeoTIFF</Pill>}
          </li>)}</ul>
        </section>}
        <div className="mt-5"><ResultCard title="Data collected" fileName="fpro-data-extract" empty={got.length ? null : busy ? 'Working on it. The progress is shown on the map.' : bad.length ? 'Nothing could be collected. The reasons are above.' : 'Pick an area, tick what you need and press Get the data.'}
          inputs={[{ label: 'West, south, east, north', value: area.box.map((v) => v.toFixed(4)).join(', ') }, { label: 'Boundary', value: area.name ?? 'Whole box' }, ...(scenes.length ? [{ label: 'Image dates', value: scenes.map((s) => s.date).join(', ') }] : [])]}
          results={got.length ? [{ label: 'Layers ready', value: got.length, digits: 0, primary: true }, { label: 'Area covered', value: size, unit: 'sq km', digits: 1 }, ...got.map((x) => ({ label: x.name, value: 'feats' in x ? x.feats.length : x.grid.w * x.grid.h, unit: 'feats' in x ? 'features' : 'cells', digits: 0 }))] : []}
          method="Collected from public sources. Standard formula for slope, hillshade, contours and indices"
          formula={['slope = atan(√(dz/dx² + dz/dy²)), 3 × 3 window', 'NDVI = (B08 - B04) / (B08 + B04)', 'NDBI = (B11 - B08) / (B11 + B08)', 'MNDWI = (B03 - B11) / (B03 + B11)', 'all files are in WGS 84 longitude and latitude (EPSG:4326)']}
          sources={[dataSource('© OpenStreetMap contributors, ODbL. Say so on any map you publish'), dataSource('Terrain Tiles on Amazon open data (SRTM, GMTED2010 and others, by Mapzen)'), dataSource('Contains modified Copernicus Sentinel data, L2A'), dataSource('ESA WorldCover project 2021, CC BY 4.0'), formulaSource('Horn 1981 (slope); Rouse 1974, Zha 2003, Xu 2006 (indices)')]}
          assumptions={['OpenStreetMap is made by volunteers. Buildings and names can be missing, so check important ones on site.', 'Heights are about 30 m detail and include buildings and trees in places. Do not use them for drainage or road levels.', 'OpenStreetMap layers cover the whole box and keep features that cross its edge. Satellite and height files are cut to your boundary.', 'OpenStreetMap boundaries are not legal boundaries.']}
        /></div>
      </>}
    />
  );
}
