import { useEffect, useMemo, useRef, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { dataSource, formulaSource } from '../../components/SourceBadge';
import { Segmented, SelectField } from '../../components/InputField';
import { Pill } from '../../components/ui';
import { LandMap, START, type Area } from '../../components/LandMap';
import { boxKm, makeGrid, sentinel, weather, worldCover } from '../../lib/landData';
import { maskOf, picture, save } from '../../lib/landOutput';
import { nd, rowHectares, type Grid } from '../../calc/landcover';
import { et0, percentile, sameWindow, spi, spiClass, vci, type Day } from '../../calc/drought';
import { writeGeoTiff } from '../../calc/geoWrite';
import { PALETTE } from '../../lib/charts';
import { fmt } from '../../lib/format';

const NOW = new Date(), MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
interface Green { grid: Grid; now: Float32Array; tif: Uint8Array; years: { year: number; value: number }[]; crop: boolean }
interface Done { days: Day[]; elev: number; lat: number; hectares: number; cropHa: number | null; green: Green | null; note: string }
const tone = (t: number): [number, number, number, number] => { const s = [[166, 60, 40], [245, 225, 150], [26, 120, 66]], k = Math.min(0.9999, Math.max(0, t)) * 2, i = k | 0; return [0, 1, 2].map((c) => s[i][c] + (s[i + 1][c] - s[i][c]) * (k - i)).concat(255) as [number, number, number, number]; };

export default function CropDrought() {
  const [area, setArea] = useState<Area>(START), [span, setSpan] = useState('90'), [month, setMonth] = useState(String(NOW.getMonth() || 12)), [back, setBack] = useState('3');
  const [busy, setBusy] = useState<string | null>(null), [err, setErr] = useState<string | null>(null), [done, setDone] = useState<Done | null>(null), [image, setImage] = useState<string | null>(null), run = useRef(0);
  useEffect(() => { let url = '', off = false; setImage(null); const g = done?.green; if (g) picture(g.grid, (i) => (Number.isFinite(g.now[i]) ? tone(g.now[i] / 0.8) : [0, 0, 0, 0])).then((u) => { url = u; if (off) URL.revokeObjectURL(u); else setImage(u); }); return () => { off = true; if (url) URL.revokeObjectURL(url); }; }, [done]);
  const pick = (a: Area) => { run.current++; setArea(a); setDone(null); setErr(null); setBusy(null); };
  const [kx, ky] = boxKm(area.box), tooBig = kx * ky > 6400;

  const go = async () => {
    const me = ++run.current, say = (t: string) => { if (me === run.current) setBusy(t); }; setErr(null); setDone(null); say('Starting');
    try {
      const lat = (area.box[1] + area.box[3]) / 2, { days, elev } = await weather(lat, (area.box[0] + area.box[2]) / 2, say), g = makeGrid(area.box, 20, 250_000), m = maskOf(area, g), rh = rowHectares(g), sum = (t: (i: number) => boolean) => { let s = 0; for (let i = 0; i < m.length; i++) if (t(i)) s += rh[(i / g.w) | 0]; return s; };
      const hectares = sum((i) => !!m[i]); let green: Green | null = null, cropHa: number | null = null, note = '';
      if (back !== '0') try {
        let cover: Uint8Array | null = null; try { cover = await worldCover(g, 2021, say); cropHa = sum((i) => !!m[i] && cover![i] === 3); } catch { note = 'The cropland map could not be read, so greenness covers the whole area.'; }
        const crop = !!cropHa && cropHa / hectares > 0.02, top = +month <= NOW.getMonth() ? NOW.getFullYear() : NOW.getFullYear() - 1, years: Green['years'] = []; let now: Float32Array | null = null;
        for (let y = top; y >= Math.max(2017, top - +back); y--) {
          try { const { bands: b, clear } = await sentinel(g, y, [+month], say), v = b.B08.map((x, i) => (clear[i] && m[i] && (!crop || cover![i] === 3) ? nd(x, b.B04[i]) : NaN)), ok = v.filter(Number.isFinite); if (ok.length > v.length * (crop ? cropHa! / hectares : 1) * 0.4) { years.unshift({ year: y, value: ok.reduce((a, c) => a + c, 0) / ok.length }); now ??= v; } } catch (e) { if (y === top) note = (e as Error).message; }
          if (me !== run.current) return;
        }
        if (now && years.length) green = { grid: g, now, years, crop, tif: writeGeoTiff(now.map((x) => (Number.isFinite(x) ? x : -9999)), g, { noData: -9999 }) }; else note ||= 'No clear satellite image was found for this month.';
      } catch (e) { note = (e as Error).message; }
      if (me === run.current) setDone({ days, elev, lat, hectares, cropHa, green, note });
    } catch (e) { if (me === run.current) setErr((e as Error).message); }
    if (me === run.current) setBusy(null);
  };

  const r = useMemo(() => {
    if (!done) return null; const { days, lat, elev } = done, n = +span, rain = sameWindow(days, n, (d) => d.rain), hist = rain.history.map((h) => h.value), same = days.filter((d) => d.date <= new Date(Date.parse(days[days.length - 1].date) - 50 * 864e5).toISOString().slice(0, 10)), root = sameWindow(same, 7, (d) => d.root, true), et = (d: Day) => et0(d, lat, elev), need = sameWindow(days.slice(-n - 1), n, et).now;
    const last = days[days.length - 1], months: { label: string; rain: number; normal: number }[] = [], by = new Map<string, number>(), full = new Map<string, number>(); for (const d of days) { const k = d.date.slice(0, 7); by.set(k, (by.get(k) ?? 0) + d.rain); full.set(k, (full.get(k) ?? 0) + 1); }
    for (const k of [...by.keys()].slice(-12)) { const mm = k.slice(5), past = [...by].filter(([q]) => q.slice(5) === mm && q !== k).map(([, v]) => v), share = k === last.date.slice(0, 7) ? full.get(k)! / new Date(+k.slice(0, 4), +mm, 0).getDate() : 1; months.push({ label: `${MONTHS[+mm - 1].slice(0, 3)} ${k.slice(2, 4)}`, rain: by.get(k)!, normal: mean(past) * share }); }
    const heat = days.slice(-n).filter((d) => d.tmax >= 40).length, week = days.slice(-7);
    return { last, rain: rain.now, normal: mean(hist), years: hist.length, spi: spi(hist, rain.now), root: root.now, rootTo: same[same.length - 1].date, rootPct: percentile(root.history.map((h) => h.value), root.now), need, deficit: Math.max(0, need - rain.now), months, heat, tmax: mean(week.map((d) => d.tmax)), tmin: mean(week.map((d) => d.tmin)) };
  }, [done, span]);
  const gr = done?.green, nowG = gr?.years[gr.years.length - 1], score = gr && gr.years.length >= 3 ? vci(nowG!.value, gr.years.map((y) => y.value)) : NaN, ha = done ? (done.cropHa && done.cropHa / done.hectares > 0.02 ? done.cropHa : done.hectares) : 0, opts = { plugins: { legend: { display: true } }, scales: { x: { grid: { display: false } } } };
  const chart = 'rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7';

  return (
    <ToolPage id="crop-drought"
      intro="Pick an area to see how its rain, soil moisture and crops compare with other years, and how much water crops have needed. Weather comes from NASA for the centre of the area, day by day since 1985. Crop greenness comes from Sentinel-2 images. This tool needs the internet."
      inputs={<>
        <LandMap area={area} onArea={pick} image={image} busy={busy} />
        <Segmented label="Period to look at" value={span} onChange={setSpan} options={[{ value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: '180', label: 'Last 180 days' }]} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Month for crop greenness" value={month} onChange={setMonth} options={MONTHS.map((x, i) => ({ value: String(i + 1), label: x }))} help="The most recent one that has ended" />
          <SelectField label="Compare greenness with" value={back} onChange={setBack} options={[{ value: '0', label: 'Skip greenness (faster)' }, { value: '3', label: '3 earlier years' }, { value: '5', label: '5 earlier years' }]} />
        </div>
        {tooBig && <p role="alert" className="text-[13px] text-bad">This area is larger than 80 × 80 km. Pick a smaller one.</p>}
        <Pill onClick={go} kind="accent" arrow disabled={!!busy || tooBig}>{busy ? 'Working' : 'Check this area'}</Pill>
      </>}
      result={<>
        {r && <section className={chart}><h2 className="head-3">Rain in the last 12 months</h2><p className="mt-1 text-[13px] text-slate-600">Millimetres a month, against the average since 1985. The current month is counted up to {r.last.date}.</p><div className="mt-4 h-[260px]"><Bar options={opts} data={{ labels: r.months.map((m) => m.label), datasets: [{ label: 'Rain', data: r.months.map((m) => m.rain), backgroundColor: PALETTE[1] }, { label: 'Average', data: r.months.map((m) => m.normal), backgroundColor: PALETTE[3] }] }} /></div></section>}
        {gr && <section className={`mt-5 ${chart}`}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="head-3">Greenness in {MONTHS[+month - 1]}</h2><Pill small kind="secondary" onClick={() => save(`NDVI_${nowG!.year}_${month}.tif`, gr.tif, 'image/tiff')}>GeoTIFF {nowG!.year}</Pill></div><p className="mt-1 text-[13px] text-slate-600">Average NDVI of {gr.crop ? 'cropland' : 'the whole area'}. The map shows {nowG!.year}: brown is bare, green is dense.</p><div className="mt-4 h-[220px]"><Bar options={{ ...opts, plugins: { legend: { display: false } }, scales: { ...opts.scales, y: { min: 0 } } }} data={{ labels: gr.years.map((y) => String(y.year)), datasets: [{ label: 'NDVI', data: gr.years.map((y) => y.value), backgroundColor: gr.years.map((y) => (y === nowG ? PALETTE[1] : PALETTE[3])) }] }} /></div></section>}
        {done?.note && <p role="alert" className="mt-4 text-[13px] text-slate-600">{done.note}</p>}
        <div className="mt-5"><ResultCard title="Crop, drought and weather" fileName="fpro-crop-drought" error={err} empty={done ? null : busy ? 'Working on it. The progress is shown on the map.' : 'Pick an area and press Check this area.'}
          inputs={[{ label: 'Centre', value: `${((area.box[1] + area.box[3]) / 2).toFixed(4)}, ${((area.box[0] + area.box[2]) / 2).toFixed(4)}` }, { label: 'Boundary', value: area.name ?? 'Whole box' }, { label: 'Period', value: `Last ${span} days` }, ...(r ? [{ label: 'Weather up to', value: r.last.date }] : [])]}
          results={r ? [
            { label: `Drought index, SPI ${span} days`, value: r.spi ?? 'Not enough rain days', digits: 2, primary: true, note: r.spi === null ? undefined : spiClass(r.spi) },
            { label: 'Rain', value: r.rain, unit: 'mm', digits: 1, primary: true, note: r.normal > 0 ? `${fmt((r.rain / r.normal) * 100, 0)}% of the ${fmt(r.normal, 1)} mm average for these dates` : undefined },
            { label: 'Water shortfall', value: r.deficit, unit: 'mm', digits: 0, primary: true, note: 'Reference crop need minus rain' },
            { label: 'Reference crop water need', value: r.need, unit: 'mm', digits: 0 }, { label: `Shortfall over ${fmt(ha, 0)} ha`, value: (r.deficit * ha * 10) / 1e6, unit: 'million m³', digits: 2, note: ha === done!.cropHa ? 'Cropland in 2021' : 'Whole area' },
            { label: `Root zone soil wetness, week to ${r.rootTo}`, value: r.root * 100, unit: '%', digits: 0, note: `Wetter than ${fmt(r.rootPct, 0)}% of earlier years on these dates` },
            ...(Number.isFinite(score) ? [{ label: 'Crop condition (VCI)', value: score, unit: 'of 100', digits: 0, note: `100 is the greenest of ${gr!.years.length} years` }] : []), ...(nowG ? [{ label: `Greenness, ${MONTHS[+month - 1]} ${nowG.year}`, value: nowG.value, unit: 'NDVI', digits: 2 }] : []),
            { label: 'Last 7 days, high and low', value: `${fmt(r.tmax, 1)} / ${fmt(r.tmin, 1)}`, unit: '°C' }, { label: 'Days at 40 °C or more', value: r.heat, digits: 0 },
          ] : []}
          method="Standard formula: SPI, FAO-56 Penman-Monteith and VCI"
          formula={['SPI = normal score of the gamma probability of the rain total', 'ET0 = [0.408 Δ (Rn - G) + γ 900 / (T + 273) u2 (es - ea)] / [Δ + γ (1 + 0.34 u2)]', 'shortfall = max(0, ET0 - rain)', 'volume (m³) = shortfall (mm) × area (ha) × 10', 'VCI = 100 (NDVI - lowest) / (highest - lowest)']}
          sources={[dataSource('NASA POWER daily weather (MERRA-2 and CERES), NASA Langley Research Center'), dataSource('Contains modified Copernicus Sentinel data, L2A'), dataSource('ESA WorldCover project 2021, CC BY 4.0'), formulaSource('McKee, Doesken and Kleist 1993 (SPI and its classes); Allen et al. 1998, FAO-56 (ET0); Kogan 1995 (VCI)')]}
          assumptions={['NASA weather is a model on a grid of about 50 km, not a rain gauge. For official figures use the Pakistan Meteorological Department.', 'NASA fills the last weeks with a second weather model until the main one is ready. Soil wetness jumps where they meet, so it is shown for a week about 50 days back. Recent rain can change a little later.', 'Water need is for reference grass. Multiply by the crop coefficient of your crop and stage. Canal and groundwater supply are not counted.', 'SPI uses the same dates of every year since 1985. In dry seasons with almost no rain it says little.', 'VCI from a few years only ranks those years. Sowing dates and crop changes also move it.', 'It does not forecast pests or yield. Those need field records to be trusted.']}
        /></div>
      </>}
    />
  );
}
