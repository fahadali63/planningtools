import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Layers } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { dataSource, formulaSource } from '../../components/SourceBadge';
import { Segmented, SelectField, NumberField } from '../../components/InputField';
import { Pill } from '../../components/ui';
import { LandMap, START, type Area } from '../../components/LandMap';
import { makeGrid, sentinel, worldCover, boxKm, type Scene } from '../../lib/landData';
import { classPicture, classRows, maskOf, save, toMapMaker } from '../../lib/landOutput';
import { agreement, byRules, changeTable, classAreas, features, LULC, pickSamples, predict, smooth, trainForest, type Grid } from '../../calc/landcover';
import { writeGeoTiff } from '../../calc/geoWrite';
import { fmt } from '../../lib/format';

type Way = 'auto' | 'esa' | 'rules';
const SEASONS = [{ value: 'rabi', label: 'February and March', m: [2, 3] }, { value: 'summer', label: 'April to June', m: [4, 5, 6] }, { value: 'autumn', label: 'September and October', m: [9, 10] }, { value: 'winter', label: 'November to January', m: [11, 12, 1] }];
const NOW = new Date();
interface OneMap { label: string; year: string; map: Uint8Array; areas: Float64Array; scenes: Scene[]; score?: { overall: number; kappa: number; cells: number } }
interface Done { g: Grid & { metres: number }; way: Way; maps: OneMap[]; season: string; area: Area }
const pause = () => new Promise((r) => setTimeout(r));

export default function LulcGenerator() {
  const [area, setArea] = useState<Area>(START), [way, setWay] = useState<Way>('auto'), [year, setYear] = useState(String(NOW.getFullYear() - (NOW.getMonth() < 3 ? 1 : 0))), [earlier, setEarlier] = useState(''), [season, setSeason] = useState('rabi');
  const [cuts, setCuts] = useState({ water: '0', trees: '0.6', green: '0.3', built: '-0.05' });
  const [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [done, setDone] = useState<Done | null>(null), [view, setView] = useState(0), [image, setImage] = useState<string | null>(null);
  const run = useRef(0);
  const years = useMemo(() => Array.from({ length: NOW.getFullYear() - 2016 }, (_, i) => String(NOW.getFullYear() - i)), []);
  const pick = (a: Area) => { run.current++; setArea(a); setDone(null); setBusy(null); setErr(null); };
  const [kx, ky] = boxKm(area.box), tooBig = kx * ky > 6400;

  useEffect(() => {
    let url: string | null = null, off = false; setImage(null);
    if (done) classPicture(done.maps[view].map, done.g).then((u) => { url = u; if (off) URL.revokeObjectURL(u); else setImage(u); });
    return () => { off = true; if (url) URL.revokeObjectURL(url); };
  }, [done, view]);

  const go = async () => {
    const me = ++run.current, say = (t: string) => { if (run.current === me) setBusy(t); };
    setErr(null); setDone(null); setView(0); say('Starting');
    try {
      const g = makeGrid(area.box, 10), mask = maskOf(area, g), cut = (m: Uint8Array) => m.map((c, i) => (mask[i] ? c : 0)), maps: OneMap[] = [];
      const ref = way === 'rules' ? null : await worldCover(g, 2021, say);
      if (way === 'esa') { const map = cut(ref!); maps.push({ label: 'ESA WorldCover 2021', year: '2021', map, areas: classAreas(map, g), scenes: [] }); }
      else for (const y of [...(earlier && earlier < year ? [earlier] : []), year]) {
        const s = SEASONS.find((x) => x.value === season)!, { bands, clear, scenes } = await sentinel(g, +y, s.m, say);
        say(`Making the ${y} map`); await pause();
        const f = features(bands, g); let map = new Uint8Array(g.w * g.h), score: OneMap['score'];
        const each = async (cls: (i: number) => number) => { for (let i = 0; i < map.length; i++) { if (clear[i]) map[i] = cls(i); if (i % 60000 === 0) { say(`Making the ${y} map, ${Math.round((i / map.length) * 100)}%`); await pause(); if (run.current !== me) return; } } };
        if (way === 'auto') {
          const smp = pickSamples(ref!, (i) => !!clear[i], g); if (smp.teach.length < 100 || !smp.check.length) throw new Error('This area is too small or too uniform to learn from. Pick a larger area.');
          const forest = trainForest(f, smp.teach, Uint8Array.from(smp.teach, (i) => ref![i])), votes = new Uint8Array(9);
          score = { ...agreement(Array.from(smp.check, (i) => ref![i]), Array.from(smp.check, (i) => predict(forest, f, i))), cells: smp.check.length };
          await each((i) => predict(forest, f, i, votes));
        } else { const c = { water: +cuts.water, trees: +cuts.trees, green: +cuts.green, built: +cuts.built }; await each((i) => byRules(f, i, c)); }
        if (run.current !== me) return;
        map = cut(smooth(map, g)); maps.push({ label: y, year: y, map, areas: classAreas(map, g), scenes, score });
      }
      if (run.current !== me) return;
      setDone({ g, way, maps, season: SEASONS.find((x) => x.value === season)!.label, area }); setView(maps.length - 1);
    } catch (e) { if (run.current === me) setErr((e as Error).message); }
    if (run.current === me) setBusy(null);
  };

  const cur = done?.maps[view], total = cur ? cur.areas.slice(1).reduce((a, b) => a + b, 0) : 0, used = cur ? LULC.filter((k) => cur.areas[k.id] > 0) : [];
  const change = done && done.maps.length === 2 ? changeTable(done.maps[0].map, done.maps[1].map, done.g) : null;
  const both = change ? LULC.filter((k) => change[k.id].some((v) => v > 0) || change.some((r) => r[k.id] > 0)) : [];
  const file = (m: OneMap) => `LULC_${m.year}`, tif = (m: OneMap) => writeGeoTiff(m.map, done!.g, { noData: 0, colors: LULC });
  const newBuilt = change ? change.reduce((s, r, i) => s + (i === 1 ? 0 : r[1]), 0) : 0;

  return (
    <ToolPage id="lulc-generator"
      intro="Pick an area and FPro makes a land use and land cover map of it from free Sentinel-2 satellite images, with the area of every class. Add an earlier year to see what changed. This tool needs the internet: it asks the public image archives for the area you pick. Your boundary file stays in your browser."
      inputs={<>
        <LandMap area={area} onArea={pick} image={image} busy={busy} />
        <Segmented label="How to make the map" value={way} onChange={setWay} options={[{ value: 'auto', label: 'Automatic' }, { value: 'esa', label: 'Ready map, 2021' }, { value: 'rules', label: 'My own cut-offs' }]} />
        <p className="!mt-2 text-[13px] leading-5 text-slate-600">{way === 'auto' ? 'Learns what each class looks like in your area from the ESA WorldCover 2021 map, then reads the satellite image of the year you choose.' : way === 'esa' ? 'Shows the ESA WorldCover 2021 map as published, at 10 m. No satellite image is read.' : 'Sorts each cell by index values you can change. It cannot tell cropland from grass.'}</p>
        {way !== 'esa' && <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label="Year" value={year} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />
          <SelectField label="Months" value={season} onChange={setSeason} options={SEASONS.map(({ value, label }) => ({ value, label }))} />
          <SelectField label="Compare with an earlier year" value={earlier} onChange={setEarlier} options={[{ value: '', label: 'No comparison' }, ...years.filter((y) => y < year).map((y) => ({ value: y, label: y }))]} />
        </div>}
        {way === 'rules' && <div className="grid gap-4 sm:grid-cols-2">{([['water', 'Water when MNDWI is above'], ['trees', 'Trees when NDVI is at least'], ['green', 'Grass and shrub when NDVI is at least'], ['built', 'Built-up when NDBI is above']] as const).map(([k, l]) => <NumberField key={k} label={l} value={cuts[k]} onChange={(v) => setCuts({ ...cuts, [k]: v })} min={-1} max={1} step={0.05} help="Typical value, verify for your project" />)}</div>}
        {tooBig && <p role="alert" className="text-[13px] text-bad">This area is larger than 80 × 80 km. Pick a smaller one.</p>}
        <Pill onClick={go} kind="accent" arrow disabled={!!busy || tooBig}>{busy ? 'Working' : 'Make the map'}</Pill>
      </>}
      result={<>
        {done && cur && <section className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="head-3">Classes on the map</h2>{done.maps.length > 1 && <Segmented label="" value={String(view)} onChange={(v) => setView(+v)} options={done.maps.map((m, i) => ({ value: String(i), label: m.label }))} />}</div>
          <ul className="mt-5 space-y-3">{used.map((k) => <li key={k.id} className="grid grid-cols-[14px_minmax(0,130px)_1fr_auto] items-center gap-3 text-sm"><i className="size-3.5 rounded" style={{ background: k.color }} /><span className="font-semibold">{k.name}</span><span className="h-2 rounded-full bg-slate-100"><i className="block h-2 rounded-full" style={{ width: `${(cur.areas[k.id] / total) * 100}%`, background: k.color }} /></span><span className="font-mono text-[13px]">{fmt(cur.areas[k.id], 1)} ha · {fmt((cur.areas[k.id] / total) * 100, 1)}%</span></li>)}</ul>
          <div className="no-print mt-6 flex flex-wrap gap-2">
            <Pill icon={Layers} onClick={() => toMapMaker(done.maps.map((m) => ({ name: file(m), data: tif(m) })), done.area.shape ? [{ name: 'Study_area', feats: done.area.shape }] : [], { title: 'Land use and land cover', subtitle: `${done.maps.map((m) => m.year).join(' and ')}${done.area.name ? `, ${done.area.name}` : ''}`, classes: done.maps.map((m) => ({ file: file(m), rows: classRows() })) })}>Make a print map</Pill>
            {done.maps.map((m) => <Pill key={m.label} kind="secondary" icon={Download} onClick={() => save(`${file(m)}.tif`, tif(m), 'image/tiff')}>GeoTIFF {m.year}</Pill>)}
          </div>
        </section>}
        {change && <section className="mt-5 overflow-x-auto rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7"><h2 className="head-3">What changed, {done!.maps[0].year} to {done!.maps[1].year}</h2><p className="mt-1 text-[13px] text-slate-600">Hectares. Read across: land that was the class on the left became the class at the top.</p>
          <table className="mt-4 w-full text-right font-mono text-[12.5px]"><thead><tr><th className="p-2 text-left font-sans">Was</th>{both.map((k) => <th key={k.id} className="p-2 font-sans">{k.name}</th>)}</tr></thead><tbody>{both.map((r) => <tr key={r.id} className="border-t border-slate-200"><th className="p-2 text-left font-sans">{r.name}</th>{both.map((c) => <td key={c.id} className={`p-2 ${r.id === c.id ? 'bg-slate-100' : ''}`}>{fmt(change[r.id][c.id], 1)}</td>)}</tr>)}</tbody></table></section>}
        <div className="mt-5"><ResultCard title="Land cover" fileName="fpro-lulc" error={err} empty={done ? null : busy ? 'Working on it. The progress is shown on the map.' : 'Pick an area and press Make the map.'}
          inputs={done ? [{ label: 'West, south, east, north', value: done.g.box.map((v) => v.toFixed(4)).join(', ') }, { label: 'Boundary', value: done.area.name ?? 'Whole box' }, { label: 'Cell size', value: `${fmt(done.g.metres, 0)} m` }, ...(done.way === 'esa' ? [] : [{ label: 'Months', value: done.season }]), ...(done.way === 'rules' ? Object.entries(cuts).map(([k, v]) => ({ label: `Cut-off, ${k}`, value: v })) : [])] : []}
          results={done && cur ? [
            { label: `Built-up area, ${cur.year}`, value: cur.areas[1], unit: 'ha', digits: 1, primary: true, note: `${fmt((cur.areas[1] / total) * 100, 1)}% of the mapped area` },
            ...(change ? [{ label: 'Turned built-up', value: newBuilt, unit: 'ha', digits: 1, primary: true, note: `Since ${done.maps[0].year}. Includes mapping errors` }] : []),
            ...(cur.score ? [{ label: 'Agreement with ESA', value: cur.score.overall * 100, unit: '%', digits: 1, primary: true, note: `Kappa ${fmt(cur.score.kappa, 2)}, on ${fmt(cur.score.cells, 0)} cells not used for learning` }] : []),
            { label: 'Mapped area', value: total, unit: 'ha', digits: 1 },
            ...used.filter((k) => k.id !== 1).map((k) => ({ label: k.name, value: cur.areas[k.id], unit: `ha · ${fmt((cur.areas[k.id] / total) * 100, 1)}%`, digits: 1 })),
            ...cur.scenes.map((s) => ({ label: 'Image used', value: s.date, note: s.id })),
          ] : []}
          extraSheets={done ? [{ name: 'Classes', rows: [['Class', ...done.maps.map((m) => `${m.label} (ha)`)], ...LULC.map((k) => [k.name, ...done.maps.map((m) => m.areas[k.id])])] }, ...(change ? [{ name: 'Change (ha)', rows: [['From / to', ...both.map((k) => k.name)], ...both.map((r) => [r.name, ...both.map((c) => change[r.id][c.id])])] }] : [])] : undefined}
          method={way === 'auto' ? 'Standard formula: random forest classification of a Sentinel-2 image' : way === 'esa' ? 'Published map: ESA WorldCover 10 m, 2021' : 'Standard formula: cut-offs on spectral indices'}
          formula={['NDVI = (B08 - B04) / (B08 + B04)', 'NDBI = (B11 - B08) / (B11 + B08)', 'MNDWI = (B03 - B11) / (B03 + B11)', ...(way === 'auto' ? ['class = the vote of 30 decision trees on 6 bands, 3 indices and their surroundings', 'kappa = (observed agreement - chance agreement) / (1 - chance agreement)'] : []), 'area = sum of cell areas at their latitude']}
          sources={[dataSource('Contains modified Copernicus Sentinel data, L2A, from the Amazon open data archive'), dataSource('ESA WorldCover project 2021, contains modified Copernicus Sentinel data, CC BY 4.0'), formulaSource('Breiman 2001 (random forest); Rouse 1974 (NDVI); Zha 2003 (NDBI); Xu 2006 (MNDWI); Cohen 1960 (kappa)')]}
          assumptions={['This is land cover seen from above, not the legal or zoned land use. Check it on site before using it in a plan.', 'The agreement figure compares with the ESA map, not with the ground. For a report, check at least 50 points for each class yourself.', 'Change between two years includes mapping errors in both maps. Small changes may not be real.', 'Clouds are removed and filled from the next clearest image. Cells that are never clear are left out of the areas. A spot marked as cloud in three images, the last nearly cloudless, is treated as a bright roof.', 'Fields after harvest can look like bare land. Compare the same months in both years.']}
        /></div>
      </>}
    />
  );
}
