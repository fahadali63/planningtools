import { ToolPage } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { SeriesInput } from '../../components/SeriesInput';
import { Figure, North, ScaleBar, lbl, lblInk, INK, MUSTARD, BAD, GOOD } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { haversine, project, type LngLat } from '../../calc/geo';
import { fmt, num } from '../../lib/format';

const FAC = 'School, Govt Girls High School, 31.4697, 74.2728\nSchool, Model School, 31.4752, 74.2851\nHealth, BHU Township, 31.4610, 74.2900\nPark, Neighbourhood Park, 31.4720, 74.2780\nMarket, Main Market, 31.4660, 74.2800';
const ORI = 'Block A, 31.4700, 74.2760\nBlock B, 31.4640, 74.2860\nBlock C, 31.4790, 74.2920\nBlock D, 31.4580, 74.2740';

const parse = (t: string, n: number) => t.trim().split(/\r?\n/).map((l) => l.split(',').map((x) => x.trim())).filter((r) => r.length >= n && Number.isFinite(Number(r[n - 2])) && Number.isFinite(Number(r[n - 1])));

export default function Accessibility() {
  const walkKmh = useDefault('access_walk_kmh');
  const [s, set, reset] = usePersisted('accessibility', { fac: FAC, ori: ORI, mins: '15', speed: String(walkKmh), detour: '1.3' });
  const fac = parse(s.fac, 4).map((r) => ({ cat: r[0], name: r[1], p: [Number(r[3]), Number(r[2])] as LngLat }));
  const ori = parse(s.ori, 3).map((r) => ({ name: r[0], p: [Number(r[2]), Number(r[1])] as LngLat }));
  const cats = [...new Set(fac.map((f) => f.cat))];
  const speed = num(s.speed), mins = num(s.mins), det = num(s.detour) || 1;
  const reach = (speed * 1000 * mins) / 60 / det; // straight-line metres
  const err = !fac.length || !ori.length ? 'Enter facilities (category, name, lat, lon) and places to test (name, lat, lon).' : null;
  const table = ori.map((o) => ({ ...o, near: cats.map((c) => { const ds = fac.filter((f) => f.cat === c).map((f) => ({ f, d: haversine(o.p, f.p) * det })).sort((a, b) => a.d - b.d); return { c, d: ds[0]?.d ?? Infinity, name: ds[0]?.f.name ?? '-' }; }) }));
  const ok = (d: number) => (d / 1000 / speed) * 60 <= mins;
  const score = table.map((t) => t.near.filter((n) => ok(n.d)).length);

  // map
  const all = [...fac.map((f) => f.p), ...ori.map((o) => o.p)];
  const lat0 = all.length ? all.reduce((a, p) => a + p[1], 0) / all.length : 0, lon0 = all.length ? all.reduce((a, p) => a + p[0], 0) / all.length : 0;
  const xy = all.map((p) => project(p, lat0, lon0));
  const W = 680, H = 420, pad = 40;
  const minX = Math.min(...xy.map((p) => p[0])) - reach * 0.3, maxX = Math.max(...xy.map((p) => p[0])) + reach * 0.3, minY = Math.min(...xy.map((p) => p[1])) - reach * 0.3, maxY = Math.max(...xy.map((p) => p[1])) + reach * 0.3;
  const k = Math.min((W - 2 * pad) / Math.max(maxX - minX, 1), (H - 2 * pad) / Math.max(maxY - minY, 1));
  const S = (p: LngLat) => { const q = project(p, lat0, lon0); return [pad + (q[0] - minX) * k, H - pad - (q[1] - minY) * k]; };

  return (
    <ToolPage id="accessibility" onReset={reset}
      intro="The 15-minute neighbourhood test: from each block or mohalla, how far is the nearest school, health unit, park and market, and can people walk there within the target time? Enter coordinates from Google Earth or the GIS Converter."
      inputs={<>
        <SeriesInput label="Facilities: category, name, lat, lon" value={s.fac} onChange={(v) => set({ ...s, fac: v })} rows={7} help={`${fac.length} read`} />
        <SeriesInput label="Places to test: name, lat, lon" value={s.ori} onChange={(v) => set({ ...s, ori: v })} rows={5} help={`${ori.length} read. Sample points are illustrative.`} />
        <div className="grid grid-cols-3 gap-3">
          <NumberField label="Minutes" unit="min" value={s.mins} onChange={(v) => set({ ...s, mins: v })} />
          <NumberField label="Walk speed" unit="km/h" value={s.speed} onChange={(v) => set({ ...s, speed: v })} />
          <NumberField label="Detour" unit="x" value={s.detour} onChange={(v) => set({ ...s, detour: v })} min={1} />
        </div>
      </>}
      result={<>
        {!err && (
          <Figure title="Walking reach" note={`${mins}-minute reach ≈ ${fmt(reach, 0)} m straight line`} w={W} h={H} label="Map of facilities with walking reach circles and test places">
            {fac.map((f, i) => { const [x, y] = S(f.p); return <circle key={`r${i}`} cx={x} cy={y} r={reach * k} fill="rgba(110,110,118,0.07)" stroke="rgba(110,110,118,0.5)" />; })}
            {fac.map((f, i) => { const [x, y] = S(f.p); return <g key={`f${i}`}><rect x={x - 4} y={y - 4} width={8} height={8} fill={MUSTARD} stroke={INK} strokeWidth={0.75} /><text x={x + 7} y={y - 5} style={lbl}>{f.cat}</text></g>; })}
            {ori.map((o, i) => { const [x, y] = S(o.p); const full = score[i] === cats.length; return <g key={`o${i}`}><circle cx={x} cy={y} r={5} fill={full ? GOOD : BAD} stroke="#fff" /><text x={x + 8} y={y + 4} style={lblInk}>{o.name} {score[i]}/{cats.length}</text></g>; })}
            <North x={W - 24} y={36} /><ScaleBar x={pad} y={H - 22} px={500 * k} text="500 m" />
          </Figure>
        )}
        <ResultCard title="15-minute access" fileName="fpro-accessibility" error={err}
          inputs={[{ label: 'Facilities', value: fac.length }, { label: 'Places tested', value: ori.length }, { label: 'Target', value: `${s.mins} min at ${s.speed} km/h, detour ${s.detour}` }]}
          results={err ? [] : [
            { label: 'Places with every service in reach', value: score.filter((x) => x === cats.length).length, unit: `of ${ori.length}`, digits: 0, primary: true },
            ...table.flatMap((t) => t.near.map((n) => ({ label: `${t.name}: nearest ${n.c}`, value: n.d, unit: `m · ${fmt((n.d / 1000 / speed) * 60, 0)} min · ${n.name}`, digits: 0, tone: (ok(n.d) ? 'good' : 'bad') as 'good' | 'bad' }))),
          ]}
          method="Nearest facility by great-circle distance times a detour factor; walking time at a set speed"
          formula={['network distance ≈ straight-line distance x detour factor', 'walk time = distance / speed']}
          sources={[formulaSource('Haversine nearest-facility analysis; 15-minute city concept (Moreno 2016)'), typicalSource('Walking speed and detour factor (Settings)')]}
          assumptions={['Straight lines times a detour factor approximate street routes; barriers such as canals, railways and walls are not seen.', 'Run a network analysis in GIS for final results.']}
        />
      </>}
    />
  );
}
