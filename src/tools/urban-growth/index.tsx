import { useEffect, useMemo, useRef, useState } from 'react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { SimBar, useTicker, useRerender } from '../../components/SimControls';
import { Figure, lbl, lblInk, INK, MUSTARD } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { growthWorld, stepGrowth, rng, type Growth } from '../../sim/models';
import { fmt, num } from '../../lib/format';

const N = 80;

export default function UrbanGrowth() {
  const [s, set, reset] = usePersisted('urban-growth', { rate: '0.35', road: '1.5', compact: '1.2', years: '25', cellAc: '10', seed: '3' });
  const key = JSON.stringify([s.seed]);
  const sim = useRef<Growth>(growthWorld(N, num(s.seed)));
  const r = useRef(rng(11));
  const start = useRef(sim.current.built.reduce((a, b) => a + b, 0));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useMemo(() => { sim.current = growthWorld(N, num(s.seed)); r.current = rng(11); start.current = sim.current.built.reduce((a, b) => a + b, 0); }, [key]);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(3);
  const rerender = useRerender();
  const g = sim.current;
  const years = Math.round(num(s.years));
  useTicker(running && g.year < years, speed, () => { stepGrowth(sim.current, r.current, num(s.rate), num(s.road), Math.max(0.2, num(s.compact))); rerender(); });
  const built = g.history.length ? g.history[g.history.length - 1] : start.current;
  const cellAc = num(s.cellAc);

  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return; const ctx = cv.getContext('2d'); if (!ctx) return;
    const k = cv.width / N;
    ctx.fillStyle = '#faf8f2'; ctx.fillRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const id = y * N + x;
      if (g.water[id]) { ctx.fillStyle = '#7fa6d6'; ctx.fillRect(x * k, y * k, k, k); }
      else if (g.built[id]) { ctx.fillStyle = '#f2b92b'; ctx.fillRect(x * k, y * k, k, k); }
      if (g.road[id]) { ctx.fillStyle = 'rgba(11,11,12,0.75)'; ctx.fillRect(x * k + k * 0.35, y * k + k * 0.35, k * 0.3, k * 0.3); }
    }
  });

  const hist = [start.current, ...g.history];
  const maxB = Math.max(...hist, 1);
  return (
    <ToolPage id="urban-growth" onReset={() => { reset(); setRunning(false); }}
      intro="A teaching model of how a town spreads. Each year, empty land turns built-up with a chance that rises with built neighbours (compact growth) and with nearness to a road (ribbon growth); the river never develops. Change the weights to compare compact and sprawling futures, then size the real SDZ with the SDZ Area tool."
      inputs={<>
        <FieldGroup title="Growth rules">
          <NumberField label="Base growth rate" unit="0-1" value={s.rate} onChange={(v) => set({ ...s, rate: v })} max={1} />
          <NumberField label="Road attraction" unit="x" value={s.road} onChange={(v) => set({ ...s, road: v })} help="Higher = more ribbon development" />
          <NumberField label="Compactness" unit="power" value={s.compact} onChange={(v) => set({ ...s, compact: v })} help="Higher = growth only next to dense areas" />
        </FieldGroup>
        <FieldGroup title="Run">
          <NumberField label="Years" unit="years" value={s.years} onChange={(v) => set({ ...s, years: v })} />
          <NumberField label="Land per cell" unit="acres" value={s.cellAc} onChange={(v) => set({ ...s, cellAc: v })} />
          <NumberField label="Random seed" unit="" value={s.seed} onChange={(v) => set({ ...s, seed: v })} />
        </FieldGroup>
      </>}
      result={<>
        <SimBar running={running && g.year < years} onToggle={() => setRunning(!running)} onReset={() => { sim.current = growthWorld(N, num(s.seed)); r.current = rng(11); rerender(); }} speed={speed} setSpeed={setSpeed} status={`year ${g.year} of ${years}`} />
        <div className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <figure className="rounded-2xl border border-navy-950/[0.08] bg-white p-5">
            <figcaption className="mb-3 text-sm font-medium text-navy-950">Built-up area <span className="ml-2 font-mono text-[11px] font-normal text-slate-500">mustard = built · blue = river · dots = roads</span></figcaption>
            <canvas ref={ref} width={560} height={560} className="h-auto w-full" role="img" aria-label={`Urban growth map at year ${g.year}`} />
          </figure>
          <Figure title="Growth curve" w={300} h={220} label="Built-up area over the simulated years">
            <line x1={30} y1={190} x2={290} y2={190} stroke={INK} />
            <polyline points={hist.map((b, i) => `${30 + (i / Math.max(years, 1)) * 260},${190 - (b / maxB) * 160}`).join(' ')} fill="none" stroke={MUSTARD} strokeWidth={2} />
            <text x={30} y={24} style={lblInk}>{fmt(built * cellAc, 0)} ac</text>
            <text x={290} y={206} textAnchor="end" style={lbl}>year {years}</text>
          </Figure>
        </div>
        <ResultCard title="Simulated growth" fileName="fpro-urban-growth"
          inputs={Object.entries(s).map(([k2, v]) => ({ label: k2, value: v }))}
          results={[
            { label: 'Built-up area now', value: built * cellAc, unit: 'acres', digits: 0, primary: true },
            { label: 'Added since start', value: (built - start.current) * cellAc, unit: 'acres', digits: 0, primary: true },
            { label: 'Average growth', value: g.year ? (((built / start.current) ** (1 / g.year)) - 1) * 100 : 0, unit: '% per year', digits: 2 },
            { label: 'Simulated years', value: g.year, digits: 0 },
          ]}
          method="Constrained cellular automaton (neighbourhood + road accessibility + random perturbation)"
          formula={['P(develop) = rate x (built neighbours / 8)^compactness x (1 + road attraction if a road is within 2 cells)', 'water cells are excluded']}
          sources={[formulaSource('Urban growth cellular automata (after White & Engelen 1993; SLEUTH concepts)')]}
          assumptions={['A synthetic town for learning, not a calibrated forecast.', 'For a real city, calibrate against mapped built-up areas from several years (see Land Conversion Watch).']}
        />
      </>}
    />
  );
}
