import { useEffect, useMemo, useRef, useState } from 'react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { SimBar, useTicker, useRerender } from '../../components/SimControls';
import { Figure, lbl, lblInk, INK, MUSTARD, FAINT, BAD, GOOD } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { corridor, stepCorridor, isRed, type Corridor } from '../../sim/models';
import { fmt, num } from '../../lib/format';

const CELL = 7.5;

/** Space-time diagram on a canvas (one pixel row per second). */
function SpaceTime({ hist, cells, signals }: { hist: number[][]; cells: number; signals: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const w = cv.width, h = cv.height, k = w / cells;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(110,110,118,0.6)'; signals.forEach((a) => ctx.fillRect(a * k, 0, 1, h));
    ctx.fillStyle = 'rgba(28,28,30,0.7)';
    hist.forEach((row, t) => row.forEach((i) => ctx.fillRect(i * k, t, Math.max(1, k * 0.6), 1)));
  });
  return <canvas ref={ref} width={720} height={240} style={{ width: '100%', height: '100%', border: '1px solid rgba(28,28,30,0.12)' }} />;
}

export default function CorridorSim() {
  const [s, set, reset] = usePersisted('corridor-sim', { length: '1500', inflow: '1300', vmax: '60', p: '0.25', nsig: '3', cycle: '90', green: '45', offset: '20' });
  const cells = Math.max(20, Math.round(num(s.length) / CELL));
  const vmax = Math.max(1, Math.round((num(s.vmax) / 3.6) / CELL));
  const nsig = Math.max(0, Math.min(6, Math.round(num(s.nsig))));
  const cfgKey = JSON.stringify(s);
  const make = () => corridor(cells, vmax, Math.min(0.9, Math.max(0, num(s.p))), num(s.inflow),
    Array.from({ length: nsig }, (_, i) => ({ at: Math.round(((i + 1) * cells) / (nsig + 1)), cycle: Math.max(10, num(s.cycle)), green: Math.min(num(s.cycle), num(s.green)), offset: Math.round(i * num(s.offset)) })), 7);
  const sim = useRef<Corridor>(make());
  const hist = useRef<number[][]>([]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useMemo(() => { sim.current = make(); hist.current = []; }, [cfgKey]);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(4);
  const rerender = useRerender();
  useTicker(running, speed * 4, () => {
    stepCorridor(sim.current);
    const row: number[] = []; sim.current.occ.forEach((o, i) => { if (o) row.push(i); });
    hist.current.push(row); if (hist.current.length > 240) hist.current.shift();
    if (sim.current.t % 2 === 0) rerender();
  });
  const c = sim.current;
  const count = c.occ.reduce((a, b) => a + b, 0);
  const meanV = count ? (Array.from(c.v).reduce((a, b, i) => a + (c.occ[i] ? b : 0), 0) / count) * CELL * 3.6 : 0;
  const flow = c.t ? (c.passed / c.t) * 3600 : 0;
  const density = count / (cells * CELL / 1000);

  const W = 760, H = 330, x0 = 20, len = 720, k = len / cells;
  return (
    <ToolPage id="corridor-sim" onReset={() => { reset(); setRunning(false); }}
      intro="Watch traffic move along an urban corridor with signalised junctions. Each vehicle follows simple driving rules (accelerate, keep a gap, slow at random); change the demand, signal timing and offsets to see queues form, platoons pass a green wave, or the corridor break down. The space-time diagram below the road shows every vehicle's path."
      inputs={<>
        <FieldGroup title="Corridor">
          <NumberField label="Length" unit="m" value={s.length} onChange={(v) => set({ ...s, length: v })} />
          <NumberField label="Demand (one lane)" unit="veh/h" value={s.inflow} onChange={(v) => set({ ...s, inflow: v })} />
          <NumberField label="Speed limit" unit="km/h" value={s.vmax} onChange={(v) => set({ ...s, vmax: v })} min={7} />
          <NumberField label="Random slowing" unit="0-0.9" value={s.p} onChange={(v) => set({ ...s, p: v })} max={0.9} />
        </FieldGroup>
        <FieldGroup title="Signals">
          <NumberField label="Junctions" unit="no." value={s.nsig} onChange={(v) => set({ ...s, nsig: v })} max={6} />
          <NumberField label="Cycle" unit="s" value={s.cycle} onChange={(v) => set({ ...s, cycle: v })} min={10} />
          <NumberField label="Green" unit="s" value={s.green} onChange={(v) => set({ ...s, green: v })} />
          <NumberField label="Offset between junctions" unit="s" value={s.offset} onChange={(v) => set({ ...s, offset: v })} help={`Green wave offset ≈ spacing / speed = ${fmt((num(s.length) / (nsig + 1)) / (num(s.vmax) / 3.6), 0)} s`} />
        </FieldGroup>
      </>}
      result={<>
        <SimBar running={running} onToggle={() => setRunning(!running)} onReset={() => { sim.current = make(); hist.current = []; rerender(); }} speed={speed} setSpeed={setSpeed} status={`t = ${c.t} s · ${count} vehicles`} />
        <Figure title="Corridor" note="top: road now · bottom: space-time diagram (last 4 minutes)" w={W} h={H} label="Animated corridor with vehicles and signals">
          <rect x={x0} y={30} width={len} height={18} fill={FAINT} />
          {Array.from(c.occ).map((o, i) => o ? <rect key={i} x={x0 + i * k} y={33} width={Math.max(1.5, k * 0.8)} height={12} fill={c.v[i] === 0 ? BAD : c.v[i] >= vmax - 1 ? GOOD : INK} /> : null)}
          {c.signals.map((sg, i) => <g key={i}><line x1={x0 + sg.at * k} y1={22} x2={x0 + sg.at * k} y2={56} stroke={isRed(c, sg) ? BAD : GOOD} strokeWidth={3} /><text x={x0 + sg.at * k} y={16} textAnchor="middle" style={lbl}>J{i + 1}</text></g>)}
          <text x={x0} y={70} style={lbl}>0</text><text x={x0 + len} y={70} textAnchor="end" style={lbl}>{s.length} m</text>
          <foreignObject x={x0} y={84} width={len} height={240}><SpaceTime hist={hist.current} cells={cells} signals={c.signals.map((sg) => sg.at)} /></foreignObject>
          <text x={x0 + len - 4} y={98} textAnchor="end" style={lblInk}>time ↓</text>
        </Figure>
        <ResultCard title="Corridor performance" fileName="fpro-corridor-sim"
          inputs={Object.entries(s).map(([k2, v]) => ({ label: k2, value: v }))}
          results={[
            { label: 'Throughput', value: flow, unit: 'veh/h', digits: 0, primary: true },
            { label: 'Average speed now', value: meanV, unit: 'km/h', digits: 0, primary: true },
            { label: 'Density now', value: density, unit: 'veh/km', digits: 0 },
            { label: 'Vehicles through', value: c.passed, digits: 0 },
            { label: 'Simulated time', value: c.t / 60, unit: 'min', digits: 1 },
          ]}
          method="Nagel-Schreckenberg cellular automaton (7.5 m cells, 1 s steps) with fixed-time signals"
          formula={['v ← min(v + 1, vmax); v ← min(v, gap); with probability p: v ← v - 1; move v cells', 'flow = vehicles out / time; density = vehicles / length']}
          sources={[formulaSource('Nagel & Schreckenberg (1992) traffic cellular automaton')]}
          assumptions={['One lane, no turning traffic, no side friction from rickshaws and parking.', 'Results are illustrative of patterns; use the Signal Timing tool and field data for design.']}
        />
      </>}
    />
  );
}
