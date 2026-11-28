import { useEffect, useMemo, useRef, useState } from 'react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { SimBar, useTicker, useRerender } from '../../components/SimControls';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { crowd, stepCrowd, rng, type Crowd } from '../../sim/models';
import { fmt, num } from '../../lib/format';

const CELL = 0.5; // m per cell (one person)

function layout(kind: string, W: number, H: number, exits: number, exitW: number) {
  const wall = new Uint8Array(W * H);
  for (let x = 0; x < W; x++) { wall[x] = 1; wall[(H - 1) * W + x] = 1; }
  for (let y = 0; y < H; y++) { wall[y * W] = 1; wall[y * W + W - 1] = 1; }
  if (kind === 'hall') for (let y = 6; y < H - 6; y += 6) for (let x = 6; x < W - 10; x++) if (x % 14 < 11) wall[y * W + x] = 1; // seating rows
  if (kind === 'bazaar') { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const bx = x % 16, by = y % 12; if (bx > 3 && bx < 13 && by > 2 && by < 9 && x > 2 && y > 2 && x < W - 3 && y < H - 3) wall[y * W + x] = 1; } }
  const ex: [number, number][] = [];
  const spots = exits === 1 ? [[W - 1, H >> 1]] : exits === 2 ? [[W - 1, H >> 1], [0, H >> 1]] : [[W - 1, H >> 1], [0, H >> 1], [W >> 1, 0], [W >> 1, H - 1]];
  spots.forEach(([x, y]) => {
    for (let d = -Math.floor(exitW / 2); d < Math.ceil(exitW / 2); d++) {
      const xx = x === 0 || x === W - 1 ? x : x + d, yy = x === 0 || x === W - 1 ? y + d : y;
      if (xx >= 0 && yy >= 0 && xx < W && yy < H) { wall[yy * W + xx] = 0; ex.push([xx, yy]); }
    }
  });
  return { wall, ex };
}

export default function CrowdSim() {
  const ws = useDefault('walk_speed');
  const [s, set, reset] = usePersisted('crowd-sim', { kind: 'hall', w: '40', h: '25', people: '600', exits: '2', exitW: '2.0', speed: String(ws) });
  const W = Math.max(10, Math.round(num(s.w) / CELL)), H = Math.max(8, Math.round(num(s.h) / CELL));
  const exitCells = Math.max(1, Math.round(num(s.exitW) / CELL));
  const key = JSON.stringify(s);
  const make = () => { const l = layout(s.kind, W, H, Math.round(num(s.exits)), exitCells); return crowd(W, H, l.wall, l.ex, Math.round(num(s.people)), 3); };
  const sim = useRef<Crowd>(make());
  const r = useRef(rng(9));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useMemo(() => { sim.current = make(); r.current = rng(9); }, [key]);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(5);
  const rerender = useRerender();
  const c = sim.current;
  const total = c.agents.length, out = c.agents.filter((a) => a.out).length;
  const done = out === total;
  useTicker(running && !done, speed * 3, () => { stepCrowd(sim.current, r.current); rerender(); });
  const secPerStep = CELL / Math.max(0.1, num(s.speed));
  const tSec = c.t * secPerStep;
  const theory = total / (1.3 * num(s.exitW) * Math.round(num(s.exits)));

  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return; const ctx = cv.getContext('2d'); if (!ctx) return;
    const k = Math.min(cv.width / W, cv.height / H);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    const maxD = Math.max(1, ...Array.from(c.dist));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const id = y * W + x;
      if (c.wall[id]) { ctx.fillStyle = '#0b0b0c'; ctx.fillRect(x * k, y * k, k, k); }
      else if (c.dist[id] === 0) { ctx.fillStyle = '#2f7d4f'; ctx.fillRect(x * k, y * k, k, k); }
      else if (c.dist[id] > 0) { ctx.fillStyle = `rgba(242,185,43,${0.04 + 0.12 * (1 - c.dist[id] / maxD)})`; ctx.fillRect(x * k, y * k, k, k); }
    }
    ctx.fillStyle = '#3d5f91';
    c.agents.forEach((a) => { if (!a.out) { ctx.beginPath(); ctx.arc((a.x + 0.5) * k, (a.y + 0.5) * k, k * 0.42, 0, Math.PI * 2); ctx.fill(); } });
  });

  return (
    <ToolPage id="crowd-sim" onReset={() => { reset(); setRunning(false); }}
      intro="Watch people leave a hall, a bazaar block or an open ground through its exits. Each person takes one 0.5 m cell and steps towards the nearest exit along the shortest walking path, waiting when the next cell is taken, so queues form at narrow exits. Compare exit widths and counts to see how evacuation time changes."
      inputs={<>
        <SelectField label="Layout" value={s.kind} onChange={(v) => set({ ...s, kind: v })} options={[{ value: 'hall', label: 'Hall with seating rows' }, { value: 'bazaar', label: 'Bazaar blocks' }, { value: 'open', label: 'Open ground' }]} />
        <FieldGroup title="Space">
          <NumberField label="Width" unit="m" value={s.w} onChange={(v) => set({ ...s, w: v })} min={5} />
          <NumberField label="Depth" unit="m" value={s.h} onChange={(v) => set({ ...s, h: v })} min={4} />
          <NumberField label="People" unit="persons" value={s.people} onChange={(v) => set({ ...s, people: v })} />
        </FieldGroup>
        <FieldGroup title="Exits">
          <SelectField label="Number of exits" value={s.exits} onChange={(v) => set({ ...s, exits: v })} options={[{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '4', label: '4' }]} />
          <NumberField label="Width of each exit" unit="m" value={s.exitW} onChange={(v) => set({ ...s, exitW: v })} min={0.5} />
          <NumberField label="Walking speed" unit="m/s" value={s.speed} onChange={(v) => set({ ...s, speed: v })} help="Typical value, verify" min={0.1} />
        </FieldGroup>
      </>}
      result={<>
        <SimBar running={running && !done} onToggle={() => setRunning(!running)} onReset={() => { sim.current = make(); r.current = rng(9); rerender(); }} speed={speed} setSpeed={setSpeed} status={`${fmt(tSec, 0)} s · ${out} of ${total} out`} />
        <figure className="mb-6 rounded-2xl border border-navy-950/[0.08] bg-white p-5">
          <figcaption className="mb-3 text-sm font-medium text-navy-950">Evacuation <span className="ml-2 font-mono text-[11px] font-normal text-slate-500">blue = people · green = exits · shading = distance to exit</span></figcaption>
          <canvas ref={ref} width={760} height={Math.round((760 * H) / W)} className="h-auto w-full" role="img" aria-label={`Crowd evacuation: ${out} of ${total} people out`} />
          <div className="mt-3 h-2 w-full overflow-hidden rounded-sm bg-slate-100"><div className="h-full bg-gold-500" style={{ width: `${(out / Math.max(total, 1)) * 100}%` }} /></div>
        </figure>
        <ResultCard title="Evacuation" fileName="fpro-crowd-sim"
          inputs={Object.entries(s).map(([k2, v]) => ({ label: k2, value: v }))}
          results={[
            { label: done ? 'Total evacuation time' : 'Time so far', value: tSec / 60, unit: 'min', digits: 2, primary: true },
            { label: 'People out', value: out, unit: `of ${total}`, digits: 0, primary: true },
            { label: 'Exit-flow estimate (hand method)', value: theory / 60, unit: 'min', digits: 2, note: 'people / (1.3 p/m/s x total exit width)' },
            { label: 'Density at start', value: total / (num(s.w) * num(s.h)), unit: 'persons/sq m', digits: 2 },
          ]}
          method="Cellular automaton crowd model: shortest-path distance field to exits, one person per 0.5 m cell"
          formula={['each step: move to the free neighbour closest to an exit', 'time per step = cell size / walking speed']}
          sources={[formulaSource('Floor-field cellular automaton (after Burstedde et al. 2001)'), typicalSource('Walking speed; 1.3 persons/m/s specific flow for the hand check')]}
          assumptions={['People know the nearest exit and do not push, panic or go back for others.', 'The grid model gives times of the same order as the hand method; it shows where queues build, not exact seconds.']}
        />
      </>}
    />
  );
}
