import { ToolPage } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { SeriesInput } from '../../components/SeriesInput';
import { Figure, lbl, lblInk, INK, MUTED } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { parseNumbers } from '../../calc/stats2';
import { fmt, num } from '../../lib/format';

const SAMPLE = [
  '212.4 212.1 211.8 211.6 211.9 212.3 212.6 212.9',
  '212.0 211.6 211.2 211.0 211.3 211.8 212.2 212.7',
  '211.7 211.2 210.7 210.4 210.8 211.3 211.9 212.4',
  '211.5 210.9 210.3 209.9 210.4 211.0 211.6 212.2',
  '211.6 211.0 210.5 210.2 210.6 211.2 211.8 212.3',
  '211.9 211.4 211.0 210.8 211.1 211.6 212.1 212.6',
  '212.3 211.9 211.6 211.4 211.7 212.1 212.5 212.9',
].join('\n');

/** Flood cells connected to the lowest cell (or the chosen inlet) below the water level: a "connected bathtub". */
export function inundate(g: number[][], wl: number, connected: boolean) {
  const R = g.length, C = Math.min(...g.map((r) => r.length));
  const wet = g.map((r) => r.slice(0, C).map(() => false));
  if (!connected) { for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) wet[i][j] = g[i][j] < wl; return wet; }
  let si = 0, sj = 0;
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) if (g[i][j] < g[si][sj]) { si = i; sj = j; }
  if (g[si][sj] >= wl) return wet;
  const q: [number, number][] = [[si, sj]]; wet[si][sj] = true;
  while (q.length) {
    const [i, j] = q.pop()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a >= 0 && a < R && b >= 0 && b < C && !wet[a][b] && g[a][b] < wl) { wet[a][b] = true; q.push([a, b]); }
    }
  }
  return wet;
}

export default function FloodInundation() {
  const [s, set, reset] = usePersisted('flood-inundation', { grid: SAMPLE, cell: '50', wl: '211.0', conn: 'yes' });
  const g = parseNumbers(s.grid);
  const C = g.length ? Math.min(...g.map((r) => r.length)) : 0;
  const err = g.length < 2 || C < 2 ? 'Paste a grid of ground levels (rows of numbers), at least 2 x 2.' : null;
  const cell = num(s.cell), wl = num(s.wl);
  const all = g.flatMap((r) => r.slice(0, C));
  const lo = all.length ? Math.min(...all) : 0, hi = all.length ? Math.max(...all) : 1;
  const wet = err ? [] : inundate(g, wl, s.conn === 'yes');
  let n = 0, vol = 0, maxD = 0;
  wet.forEach((r, i) => r.forEach((w, j) => { if (w) { n++; const d = wl - g[i][j]; vol += d * cell * cell; maxD = Math.max(maxD, d); } }));
  const W = 680, H = 400, k = Math.min(560 / Math.max(C, 1), 330 / Math.max(g.length, 1));
  return (
    <ToolPage id="flood-inundation" onReset={reset}
      intro="Simulate which parts of a site go under water at a given flood level. Paste a grid of ground levels (from a survey, a DEM exported from QGIS as XYZ/grid, or a spot-level sheet) and move the water level: the map, flooded area, depth and volume update. Use the highest flood level (HFL) from the irrigation department or a past flood mark."
      inputs={<>
        <SeriesInput label="Ground levels (rows of the grid, north at top)" value={s.grid} onChange={(v) => set({ ...s, grid: v })} rows={9} help={`${g.length} x ${C} cells read. Sample levels are illustrative.`} />
        <NumberField label="Grid cell size" unit="m" value={s.cell} onChange={(v) => set({ ...s, cell: v })} />
        <NumberField label="Water level" unit="m" value={s.wl} onChange={(v) => set({ ...s, wl: v })} />
        {!err && <input type="range" aria-label="Water level" min={lo} max={hi + 0.5} step={0.05} value={wl} onChange={(e) => set({ ...s, wl: e.target.value })} className="w-full accent-[#f25c54]" />}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.conn === 'yes'} onChange={(e) => set({ ...s, conn: e.target.checked ? 'yes' : 'no' })} /> Only cells connected to the lowest point flood</label>
      </>}
      result={<>
        {!err && (
          <Figure title="Flood extent" note={`water at ${fmt(wl, 2)} m`} w={W} h={H} label={`Grid map: ${n} of ${g.length * C} cells flooded`}>
            {g.map((r, i) => r.slice(0, C).map((z, j) => {
              const d = wet[i][j] ? wl - z : 0;
              const shade = 0.08 + ((z - lo) / Math.max(hi - lo, 0.01)) * 0.3;
              return (
                <g key={`${i}-${j}`}>
                  <rect x={20 + j * k} y={20 + i * k} width={k} height={k} fill={d > 0 ? `rgba(61,95,145,${0.25 + Math.min(1, d / Math.max(maxD, 0.01)) * 0.65})` : `rgba(15,15,17,${shade})`} stroke="#fff" strokeWidth={0.5} />
                  {k > 34 && <text x={20 + (j + 0.5) * k} y={20 + (i + 0.5) * k + 4} textAnchor="middle" style={{ ...lbl, fontSize: 9, fill: d > 0 ? '#fff' : MUTED }}>{d > 0 ? fmt(d, 1) : fmt(z, 1)}</text>}
                </g>
              );
            }))}
            <rect x={20} y={20} width={C * k} height={g.length * k} fill="none" stroke={INK} />
            <text x={20} y={H - 10} style={lbl}>blue = flooded (number = depth m) · grey = dry (number = ground level)</text>
            <text x={30 + C * k} y={34} style={lblInk}>{fmt((n * cell * cell) / 10000, 2)} ha flooded</text>
          </Figure>
        )}
        <ResultCard title="Flood inundation" fileName="fpro-flood" error={err}
          inputs={[{ label: 'Grid', value: `${g.length} x ${C}, ${s.cell} m cells` }, { label: 'Water level', value: `${s.wl} m` }, { label: 'Connected flooding', value: s.conn }]}
          results={err ? [] : [
            { label: 'Flooded area', value: (n * cell * cell) / 10000, unit: `ha · ${fmt((n / (g.length * C)) * 100, 0)}% of the grid`, digits: 2, primary: true, tone: n ? 'bad' : 'good' },
            { label: 'Deepest water', value: maxD, unit: 'm', digits: 2, primary: true },
            { label: 'Water volume', value: vol, unit: 'cu m', digits: 0 },
            { label: 'Average depth where flooded', value: n ? vol / (n * cell * cell) : 0, unit: 'm', digits: 2 },
            { label: 'Ground range', value: `${fmt(lo, 2)} to ${fmt(hi, 2)}`, unit: 'm' },
            { label: 'Fill needed to lift all cells above the water (+0.3 m)', value: g.flatMap((r) => r.slice(0, C)).reduce((a, z) => a + Math.max(0, wl + 0.3 - z) * cell * cell, 0), unit: 'cu m', digits: 0 },
          ]}
          method="Connected bathtub model: cells below the water level that connect to the lowest point are flooded"
          formula={['depth = water level - ground level', 'volume = sum(depth x cell area)', 'connectivity by 4-neighbour flood fill']}
          sources={[formulaSource('Bathtub (planar) inundation with connectivity; standard screening method')]}
          assumptions={['A screening model: it ignores flow, timing, embankments narrower than a cell and drainage.', 'Use hydraulic models (HEC-RAS) for design flood levels.', 'Levels and the water level must use the same datum.']}
        />
      </>}
    />
  );
}
