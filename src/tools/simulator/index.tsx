import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, FastForward, Save, AlertTriangle } from 'lucide-react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { CellInput, NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { CtaButton } from '../../components/motion';
import { Accordion } from '../../components/Accordion';
import { usePersisted } from '../../lib/storage';
import { useDefaultArray } from '../../store/settings';
import { losFromThresholds } from '../../calc/traffic';
import { ARMS, APPROACH, BOX, DEFAULT_CLASSES, Simulation, lightFor, summarize, type ArmId, type ClassId, type SimConfig, type Summary } from '../../sim/engine';
import { fmt, num } from '../../lib/format';

const LANE_W = 3.5;
const SIZE = 560;
const VIEW = 100; // metres from the junction centre to the canvas edge (zoomed view)
const ARM_NAMES: Record<ArmId, string> = { N: 'North', E: 'East', S: 'South', W: 'West' };

interface Saved { name: string; summary: Summary; config: string }

/** Position on canvas for a vehicle at path position p on lane `lane` of `arm` (left-hand traffic). */
function place(arm: ArmId, lane: number, p: number, scale: number) {
  const C = SIZE / 2;
  const d = (APPROACH + BOX / 2 - p) * scale; // distance before the junction centre
  const off = (lane + 0.5) * LANE_W * scale;
  switch (arm) {
    case 'N': return { x: C + off, y: C - d, angle: Math.PI / 2 };
    case 'S': return { x: C - off, y: C + d, angle: -Math.PI / 2 };
    case 'E': return { x: C + d, y: C + off, angle: Math.PI };
    case 'W': return { x: C - d, y: C - off, angle: 0 };
  }
}

function draw(ctx: CanvasRenderingContext2D, sim: Simulation) {
  const scale = (SIZE / 2) / VIEW;
  const C = SIZE / 2;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = '#f7f6f2'; ctx.fillRect(0, 0, SIZE, SIZE);
  const half = (arm: ArmId) => sim.cfg.arms[arm].lanes * LANE_W * scale;
  const hNS = Math.max(half('N'), half('S')), hEW = Math.max(half('E'), half('W'));
  ctx.fillStyle = '#e4e1d9';
  ctx.fillRect(C - hNS, 0, hNS * 2, SIZE);
  ctx.fillRect(0, C - hEW, SIZE, hEW * 2);
  // centre lines and lane lines
  ctx.strokeStyle = 'rgba(11,11,12,0.25)'; ctx.lineWidth = 1; ctx.setLineDash([8, 8]);
  ctx.beginPath(); ctx.moveTo(C, 0); ctx.lineTo(C, C - hEW); ctx.moveTo(C, C + hEW); ctx.lineTo(C, SIZE);
  ctx.moveTo(0, C); ctx.lineTo(C - hNS, C); ctx.moveTo(C + hNS, C); ctx.lineTo(SIZE, C); ctx.stroke();
  ctx.setLineDash([]);
  // stop lines + signals
  const stop = (APPROACH + BOX / 2 - APPROACH) * scale;
  for (const arm of ARMS) {
    const light = lightFor(arm, sim.t, sim.cfg);
    const col = light === 'green' ? '#2f7d4f' : light === 'amber' ? '#f2b92b' : '#c8102e';
    const w = half(arm);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#0b0b0c'; ctx.fillStyle = col;
    ctx.beginPath();
    if (arm === 'N') { ctx.moveTo(C, C - stop); ctx.lineTo(C + w, C - stop); ctx.stroke(); ctx.beginPath(); ctx.arc(C + w + 9, C - stop - 6, 6, 0, 7); ctx.fill(); }
    if (arm === 'S') { ctx.moveTo(C - w, C + stop); ctx.lineTo(C, C + stop); ctx.stroke(); ctx.beginPath(); ctx.arc(C - w - 9, C + stop + 6, 6, 0, 7); ctx.fill(); }
    if (arm === 'E') { ctx.moveTo(C + stop, C); ctx.lineTo(C + stop, C + w); ctx.stroke(); ctx.beginPath(); ctx.arc(C + stop + 6, C + w + 9, 6, 0, 7); ctx.fill(); }
    if (arm === 'W') { ctx.moveTo(C - stop, C - w); ctx.lineTo(C - stop, C); ctx.stroke(); ctx.beginPath(); ctx.arc(C - stop - 6, C - w - 9, 6, 0, 7); ctx.fill(); }
  }
  // vehicles
  for (const v of sim.vehicles) {
    const p = place(v.arm, v.lane, v.x - v.cls.length / 2, scale);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = v.cls.color;
    const L = Math.max(3, v.cls.length * scale), W = Math.max(2, v.cls.width * scale);
    ctx.fillRect(-L / 2, -W / 2, L, W);
    ctx.restore();
  }
  ctx.fillStyle = '#0b0b0c'; ctx.font = '12px ui-monospace, Consolas, monospace';
  ctx.fillText(`t = ${fmt(sim.t / 60, 1)} min`, 10, 18);
  ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.fillStyle = '#6a675f';
  ctx.fillText('N', C + hNS + 22, 14); ctx.fillText('S', C - hNS - 30, SIZE - 6); ctx.fillText('E', SIZE - 14, C + hEW + 22); ctx.fillText('W', 6, C - hEW - 10);
}

export default function Simulator() {
  const losBands = useDefaultArray('los_signal');
  const [s, set, reset] = usePersisted('simulator', {
    vol: { N: '700', E: '500', S: '650', W: '450' } as Record<string, string>,
    lanes: { N: '2', E: '2', S: '2', W: '2' } as Record<string, string>,
    mix: { motorcycle: '40', car: '40', rickshaw: '12', bus: '4', truck: '4' } as Record<string, string>,
    pcu: Object.fromEntries(DEFAULT_CLASSES.map((c) => [c.id, String(c.pcu)])) as Record<string, string>,
    cycle: '90', gNS: '42', gEW: '36', amber: '3', seed: '1',
  });
  const [saved, setSaved] = usePersisted<Saved[]>('simulator-scenarios', []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<Simulation | null>(null);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [summary, setSummary] = useState<Summary | null>(null);

  const errs = [
    ...ARMS.map((a) => validateNumber(s.vol[a], { min: 0, max: 6000 }) || validateNumber(s.lanes[a], { min: 1, max: 4 })),
    ...DEFAULT_CLASSES.map((c) => validateNumber(s.mix[c.id], { min: 0, max: 100 }) || validateNumber(s.pcu[c.id], { min: 0 })),
    validateNumber(s.cycle, { min: 20, max: 240 }), validateNumber(s.gNS, { min: 5 }), validateNumber(s.gEW, { min: 5 }), validateNumber(s.amber, { min: 0, max: 6 }), validateNumber(s.seed, { min: 0 }),
  ];
  let error = errs.find(Boolean) ?? null;
  if (!error && num(s.gNS) + num(s.gEW) + 2 * num(s.amber) > num(s.cycle)) error = 'Greens plus amber times are longer than the cycle.';
  if (!error && DEFAULT_CLASSES.reduce((a, c) => a + num(s.mix[c.id]), 0) <= 0) error = 'Vehicle mix must add up to more than zero.';
  if (!error && ARMS.some((a) => !Number.isInteger(num(s.lanes[a])))) error = 'Lanes must be whole numbers (1-4).';

  const makeConfig = useCallback((): SimConfig => ({
    arms: Object.fromEntries(ARMS.map((a) => [a, { volume: num(s.vol[a]), lanes: num(s.lanes[a]) }])) as SimConfig['arms'],
    mix: Object.fromEntries(DEFAULT_CLASSES.map((c) => [c.id, num(s.mix[c.id])])) as Record<ClassId, number>,
    classes: DEFAULT_CLASSES.map((c) => ({ ...c, pcu: num(s.pcu[c.id]) })),
    cycle: num(s.cycle), greenNS: num(s.gNS), greenEW: num(s.gEW), amber: num(s.amber), seed: Math.round(num(s.seed)),
  }), [s]);

  const restart = useCallback(() => {
    if (error) { simRef.current = null; return; }
    simRef.current = new Simulation(makeConfig());
    setSummary(null);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) draw(ctx, simRef.current);
  }, [error, makeConfig]);

  // restart when inputs change
  useEffect(() => { setRunning(false); restart(); }, [restart]);

  // hi-dpi canvas
  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = SIZE * dpr; c.height = SIZE * dpr;
    const ctx = c.getContext('2d'); if (ctx) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (simRef.current) draw(ctx, simRef.current); }
  }, []);

  // animation loop
  useEffect(() => {
    if (!running) return;
    let raf = 0, last = performance.now(), acc = 0, uiClock = 0;
    const tick = (now: number) => {
      const sim = simRef.current; const ctx = canvasRef.current?.getContext('2d');
      if (!sim || !ctx) return;
      const real = Math.min(0.1, (now - last) / 1000); last = now;
      acc += real * speed;
      while (acc >= 0.1) { sim.step(0.1); acc -= 0.1; }
      draw(ctx, sim);
      uiClock += real;
      if (uiClock > 0.5) { uiClock = 0; setSummary(summarize(sim)); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, speed]);

  const fastRun = () => {
    if (!simRef.current) return;
    setRunning(false);
    const sim = new Simulation(makeConfig());
    sim.run(900);
    simRef.current = sim;
    const ctx = canvasRef.current?.getContext('2d'); if (ctx) draw(ctx, sim);
    setSummary(summarize(sim));
  };

  const saveAs = (name: 'A' | 'B') => {
    if (!summary) return;
    const cfgText = `${ARMS.map((a) => `${a} ${s.vol[a]} veh/h x${s.lanes[a]}`).join(', ')}; cycle ${s.cycle} s (NS ${s.gNS}, EW ${s.gEW})`;
    setSaved([...saved.filter((x) => x.name !== name), { name, summary, config: cfgText }].sort((a, b) => a.name.localeCompare(b.name)));
  };

  const bands = ['A', 'B', 'C', 'D', 'E'].map((l, i) => ({ los: l, max: losBands[i] }));
  const enough = summary && summary.simMinutes >= 5 && summary.exited > 0;
  const los = summary ? losFromThresholds(summary.avgDelay, bands) : '-';
  const btn = 'group inline-flex items-center gap-1.5 rounded-lg border border-navy-950/[0.14] bg-white px-3 py-1.5 text-xs font-medium text-navy-950 hover:bg-navy-50 disabled:opacity-40';

  return (
    <ToolPage id="simulator" onReset={() => { reset(); setSaved([]); }} wide
      intro="A small 4-arm signalised junction. Vehicles follow the Intelligent Driver Model, arrive at random (Poisson) and go straight through. Watch queues build, then compare two signal plans as Scenario A and B."
      inputs={<div className="grid gap-5 lg:grid-cols-3">
        <div>
          <p className="mb-1 text-xs text-slate-500">Approaches</p>
          <table className="w-full text-sm"><thead><tr className="text-left text-[10px] text-slate-500"><th>Arm</th><th>Volume veh/h</th><th>Lanes</th></tr></thead>
            <tbody>{ARMS.map((a) => <tr key={a}><td className="py-0.5 pr-2">{ARM_NAMES[a]}</td><td className="pr-2"><CellInput ariaLabel={`${a} volume`} value={s.vol[a]} onChange={(v) => set({ ...s, vol: { ...s.vol, [a]: v } })} /></td><td><CellInput ariaLabel={`${a} lanes`} value={s.lanes[a]} onChange={(v) => set({ ...s, lanes: { ...s.lanes, [a]: v } })} /></td></tr>)}</tbody></table>
        </div>
        <div>
          <p className="mb-1 text-xs text-slate-500">Vehicle mix and PCU</p>
          <table className="w-full text-sm"><thead><tr className="text-left text-[10px] text-slate-500"><th>Class</th><th>Mix %</th><th>PCU</th></tr></thead>
            <tbody>{DEFAULT_CLASSES.map((c) => <tr key={c.id}><td className="py-0.5 pr-2"><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c.color }} />{c.label}</td><td className="pr-2"><CellInput ariaLabel={`${c.label} mix`} value={s.mix[c.id]} onChange={(v) => set({ ...s, mix: { ...s.mix, [c.id]: v } })} /></td><td><CellInput ariaLabel={`${c.label} PCU`} value={s.pcu[c.id]} onChange={(v) => set({ ...s, pcu: { ...s.pcu, [c.id]: v } })} /></td></tr>)}</tbody></table>
          <p className="mt-1 text-[11px] text-slate-500">PCU defaults: NRM Table 7.13 urban roads (car 1, motorcycle 0.75, bus/truck 3); rickshaw 1.2 is typical, verify.</p>
        </div>
        <FieldGroup title="Signal (2-phase)">
          <NumberField label="Cycle" unit="s" value={s.cycle} onChange={(v) => set({ ...s, cycle: v })} />
          <NumberField label="Amber" unit="s" value={s.amber} onChange={(v) => set({ ...s, amber: v })} />
          <NumberField label="Green N-S" unit="s" value={s.gNS} onChange={(v) => set({ ...s, gNS: v })} />
          <NumberField label="Green E-W" unit="s" value={s.gEW} onChange={(v) => set({ ...s, gEW: v })} />
          <NumberField label="Random seed" value={s.seed} onChange={(v) => set({ ...s, seed: v })} help="Same seed = same arrivals" />
        </FieldGroup>
      </div>}
      result={<div className="space-y-4">
        <p className="flex items-center gap-2.5 rounded-xl border border-gold-400/50 bg-gold-50 px-4 py-3 text-sm text-gold-800"><AlertTriangle size={16} strokeWidth={1.5} /> Planning-level estimate. Calibrate with local counts.</p>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,560px)_1fr]">
          <div className="rounded-2xl border border-navy-950/[0.08] bg-white p-3">
            <canvas ref={canvasRef} style={{ width: '100%', maxWidth: SIZE, aspectRatio: '1 / 1' }} className="mx-auto block rounded-xl" aria-label="Junction animation" />
            <div className="no-print mt-3 flex flex-wrap items-center gap-2">
              {running
                ? <button type="button" className={btn} onClick={() => setRunning(false)}><Pause size={14} /> Pause</button>
                : <CtaButton label="Play" hoverLabel="Let traffic flow" icon={Play} disabled={!!error} onClick={() => setRunning(true)} />}
              <button type="button" className={btn} onClick={() => { setRunning(false); restart(); }} disabled={!!error}><RotateCcw size={14} className="" /> Restart</button>
              <label className="inline-flex items-center gap-1 text-xs text-slate-600">Speed
                <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="rounded border border-navy-950/[0.14] px-1 py-0.5">{[1, 2, 4, 8, 16].map((x) => <option key={x} value={x}>{x}x</option>)}</select>
              </label>
              <button type="button" className={btn} onClick={fastRun} disabled={!!error}><FastForward size={14} className="" /> Run 15 min instantly</button>
            </div>
          </div>
          <ResultCard title="Junction performance" fileName="fpro-simulator" error={error}
            empty={!error && !enough ? 'Press Play (or Run 15 min instantly). Results settle after at least 5 simulated minutes.' : null}
            inputs={[...ARMS.map((a) => ({ label: `${ARM_NAMES[a]} approach`, value: `${s.vol[a]} veh/h, ${s.lanes[a]} lanes` })), { label: 'Mix', value: DEFAULT_CLASSES.map((c) => `${c.label} ${s.mix[c.id]}%`).join(', ') }, { label: 'Signal', value: `cycle ${s.cycle} s, NS ${s.gNS} s, EW ${s.gEW} s, amber ${s.amber} s` }, { label: 'Seed', value: s.seed }]}
            results={summary && enough ? [
              { label: 'Average delay', value: summary.avgDelay, unit: 's/veh', primary: true, digits: 1 },
              { label: 'Level of service', value: los, primary: true, tone: ['A', 'B', 'C'].includes(los) ? 'good' : ['E', 'F'].includes(los) ? 'bad' : 'neutral' },
              { label: 'Throughput', value: summary.throughputVph, unit: 'veh/h', primary: true, digits: 0, note: `${fmt(summary.throughputPcuph, 0)} PCU/h` },
              ...ARMS.map((a) => ({ label: `${ARM_NAMES[a]}: avg / max queue`, value: `${fmt(summary.avgQueue[a], 1)} / ${summary.maxQueue[a]}`, unit: 'veh', note: `delay ${fmt(summary.delayByArm[a], 1)} s/veh` })),
              { label: 'Simulated time', value: summary.simMinutes, unit: 'min', digits: 1 },
              { label: 'Vehicles through', value: summary.exited, digits: 0 },
            ] : []}
            method="Microsimulation: Intelligent Driver Model with fixed-time signal"
            formula={['a = a_max [1 - (v/v0)^4 - (s*/s)^2],  s* = s0 + v T + v Δv / (2 sqrt(a_max b))', 'red/amber: a virtual stopped vehicle at the stop line', 'arrivals: Poisson, headway = -ln(1 - U) / λ per lane', 'delay = travel time - free-flow time; queue = vehicles before the stop line slower than 2 m/s', 'LOS from average delay (editable limits)']}
            sources={[formulaSource('Intelligent Driver Model (Treiber, Hennecke & Helbing 2000)'), typicalSource('Vehicle class sizes, speeds and IDM parameters; LOS delay limits'), { kind: 'library', text: 'National Reference Manual (1986), Table 7.13 PCU (default PCU values), p. 193' }]}
            assumptions={['All vehicles go straight; no turning, lane changing, pedestrians or lane-sharing by motorcycles.', 'Desired speed about 50 km/h for cars (typical).', 'Results depend on the random seed and run length; run at least 15 minutes and compare with the same seed.']}
            extraSheets={saved.length ? [{ name: 'Scenarios', rows: [['Scenario', 'Setup', 'Avg delay s/veh', 'LOS', 'Throughput veh/h', 'PCU/h'], ...saved.map((x) => [x.name, x.config, +x.summary.avgDelay.toFixed(1), losFromThresholds(x.summary.avgDelay, bands), Math.round(x.summary.throughputVph), Math.round(x.summary.throughputPcuph)])] }] : []}
          >
            <div className="no-print flex flex-wrap gap-2">
              <button type="button" className={btn} disabled={!enough} onClick={() => saveAs('A')}><Save size={14} /> Save as Scenario A</button>
              <button type="button" className={btn} disabled={!enough} onClick={() => saveAs('B')}><Save size={14} /> Save as Scenario B</button>
            </div>
          </ResultCard>
        </div>
        {saved.length > 0 && (
          <Accordion title="Scenario comparison" defaultOpen>
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="border-b text-right text-xs text-slate-500"><th className="py-1 text-left">Measure</th>{saved.map((x) => <th key={x.name}>Scenario {x.name}</th>)}{saved.length === 2 && <th>B - A</th>}</tr></thead>
              <tbody>
                {([['Average delay (s/veh)', (x: Summary) => x.avgDelay, 1], ['Throughput (veh/h)', (x: Summary) => x.throughputVph, 0], ['Throughput (PCU/h)', (x: Summary) => x.throughputPcuph, 0], ...ARMS.map((a) => [`${ARM_NAMES[a]} max queue (veh)`, (x: Summary) => x.maxQueue[a], 0] as const), ['Simulated minutes', (x: Summary) => x.simMinutes, 1]] as const).map(([label, f, d]) => (
                  <tr key={label} className="border-b border-navy-950/[0.06] text-right tabular-nums"><td className="py-1 text-left">{label}</td>{saved.map((x) => <td key={x.name}>{fmt(f(x.summary), d)}</td>)}{saved.length === 2 && <td className="font-medium">{fmt(f(saved[1].summary) - f(saved[0].summary), d)}</td>}</tr>
                ))}
                <tr className="text-right"><td className="py-1 text-left">LOS</td>{saved.map((x) => <td key={x.name} className="font-medium">{losFromThresholds(x.summary.avgDelay, bands)}</td>)}{saved.length === 2 && <td />}</tr>
              </tbody>
            </table></div>
            <ul className="mt-2 space-y-0.5 text-xs text-slate-500">{saved.map((x) => <li key={x.name}><b>{x.name}:</b> {x.config}</li>)}</ul>
          </Accordion>
        )}
      </div>}
    />
  );
}
