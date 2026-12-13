import { Plus, Trash2 } from 'lucide-react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { CellInput, NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault, useDefaultArray } from '../../store/settings';
import { planSignal, losFromThresholds } from '../../calc/traffic';
import { fmt, num } from '../../lib/format';
import { PALETTE } from '../../lib/charts';

export default function SignalTiming() {
  const sat = useDefault('sat_flow_lane');
  const lost = useDefault('lost_time_phase');
  const amber = useDefault('amber');
  const los = useDefaultArray('los_signal');
  const [s, set, reset] = usePersisted('signal-timing', {
    phases: [['North-South', '800', '1', String(sat)], ['East-West', '600', '1', String(sat)]] as string[][],
    lost: String(lost), amber: String(amber), cycle: '', los: los.join(', '),
  });
  const bands = s.los.split(',').map((x) => num(x));
  const rowErr = s.phases.some((p) => validateNumber(p[1], { min: 0 }) || validateNumber(p[2], { min: 1 }) || validateNumber(p[3], { min: 1 }));
  let error: string | null = rowErr ? 'Each phase needs critical flow, lanes and saturation flow per lane.' : validateNumber(s.lost, { min: 0 }) || validateNumber(s.amber, { min: 0 }) || validateNumber(s.cycle, { min: 10, allowEmpty: true });
  if (!error && (bands.length !== 5 || bands.some((b) => !Number.isFinite(b)))) error = 'LOS limits need 5 numbers (A to E).';
  let plan: ReturnType<typeof planSignal> | null = null;
  if (!error) {
    try { plan = planSignal(s.phases.map((p) => ({ name: p[0], flow: num(p[1]), saturation: num(p[2]) * num(p[3]) })), num(s.lost), num(s.amber), s.cycle ? num(s.cycle) : null); }
    catch (e) { error = (e as Error).message; }
  }
  const bandObjs = ['A', 'B', 'C', 'D', 'E'].map((l, i) => ({ los: l, max: bands[i] }));
  const totalFlow = s.phases.reduce((a, p) => a + num(p[1]), 0);
  const avgDelay = plan ? plan.delay.reduce((a, d, i) => a + d * num(s.phases[i][1]), 0) / Math.max(1, totalFlow) : null;
  const setP = (i: number, j: number, v: string) => set({ ...s, phases: s.phases.map((p, pi) => (pi === i ? p.map((c, ci) => (ci === j ? v : c)) : p)) });

  return (
    <ToolPage id="signal-timing" onReset={reset}
      intro="Fixed-time signal design by Webster's method: optimum cycle, effective and actual green per phase, degree of saturation, delay and level of service, with a phase diagram."
      inputs={<>
        <div>
          <div className="mb-1 grid grid-cols-[1fr_70px_50px_70px_24px] gap-1.5 text-xs text-slate-500"><span>Phase (critical)</span><span>Flow pcu/h</span><span>Lanes</span><span>Sat/lane</span><span /></div>
          <div className="space-y-1.5">{s.phases.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_70px_50px_70px_24px] items-center gap-1.5">
              <input aria-label={`Phase ${i + 1} name`} value={p[0]} onChange={(e) => setP(i, 0, e.target.value)} className="min-w-0 rounded-md border border-navy-950/[0.14] px-2 py-1 text-sm" />
              <CellInput ariaLabel="Flow" value={p[1]} onChange={(v) => setP(i, 1, v)} />
              <CellInput ariaLabel="Lanes" value={p[2]} onChange={(v) => setP(i, 2, v)} />
              <CellInput ariaLabel="Saturation per lane" value={p[3]} onChange={(v) => setP(i, 3, v)} />
              <button type="button" aria-label="Remove phase" disabled={s.phases.length <= 2} onClick={() => set({ ...s, phases: s.phases.filter((_, pi) => pi !== i) })} className="text-slate-400 hover:text-bad disabled:opacity-30"><Trash2 size={14} /></button>
            </div>))}</div>
          <button type="button" disabled={s.phases.length >= 6} onClick={() => set({ ...s, phases: [...s.phases, [`Phase ${s.phases.length + 1}`, '300', '1', String(sat)]] })} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-navy-950"><Plus size={14} /> Add phase</button>
          <p className="mt-1 text-xs text-slate-500">Enter the critical (highest flow per lane) movement of each phase.</p>
        </div>
        <FieldGroup title="Timing">
          <NumberField label="Lost time per phase" unit="s" value={s.lost} onChange={(v) => set({ ...s, lost: v })} source={typicalSource('Settings')} />
          <NumberField label="Amber time" unit="s" value={s.amber} onChange={(v) => set({ ...s, amber: v })} source={typicalSource('Settings')} />
          <NumberField label="Fixed cycle (optional)" unit="s" allowEmpty value={s.cycle} onChange={(v) => set({ ...s, cycle: v })} help="Leave empty to use Webster's optimum (rounded up to 5 s)" />
        </FieldGroup>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700">LOS delay limits A, B, C, D, E <span className="font-normal text-slate-500">(s/veh)</span></label>
          <input value={s.los} onChange={(e) => set({ ...s, los: e.target.value })} className="rounded-lg border border-navy-950/[0.14] px-3 py-2 text-sm" />
          <span className="text-xs text-gold-700">Typical value, verify: HCM-style limits; not in library.</span>
        </div>
      </>}
      result={<ResultCard title="Signal plan" fileName="fpro-signal-timing" error={error}
        inputs={[...s.phases.map((p) => ({ label: p[0], value: `${p[1]} pcu/h, ${p[2]} lane(s), ${p[3]} pcu/h/lane` })), { label: 'Lost time/phase', value: `${s.lost} s` }, { label: 'Amber', value: `${s.amber} s` }, { label: 'Cycle', value: s.cycle || 'Webster optimum' }]}
        results={plan ? [
          { label: 'Cycle length', value: plan.cycle, unit: 's', primary: true, digits: 0 },
          { label: 'Webster optimum C0', value: plan.C0, unit: 's', primary: true, digits: 1 },
          { label: 'Junction LOS (flow-weighted delay)', value: `${losFromThresholds(avgDelay ?? 0, bandObjs)} (${fmt(avgDelay, 1)} s/veh)`, primary: true, tone: (avgDelay ?? 0) <= bands[2] ? 'good' : (avgDelay ?? 0) > bands[3] ? 'bad' : 'neutral' },
          { label: 'Sum of flow ratios Y', value: plan.Y, digits: 3 },
          { label: 'Total lost time L', value: num(s.lost) * s.phases.length, unit: 's', digits: 0 },
        ] : []}
        method="Webster (1958) optimum cycle and delay"
        formula={['y = q / s for the critical lane group of each phase; Y = Σy', 'C0 = (1.5 L + 5) / (1 - Y)', 'effective green g = (y / Y)(C - L); actual green = g + lost - amber', 'x = q / (s g / C)', 'd = C(1-λ)² / (2(1-λx)) + x² / (2q(1-x)) - 0.65 (C/q²)^(1/3) x^(2+5λ)']}
        sources={[formulaSource('Webster optimum cycle and delay formula'), typicalSource('Saturation flow, lost time, amber and LOS limits (Settings)')]}
        assumptions={['Fixed-time, isolated junction; no pedestrian phase minimums applied.', 'Cycle is kept between 25 and 180 s when automatic.', 'Flows in PCU; use Traffic Count Analyzer or Road Capacity tool to convert vehicles to PCU.']}
        extraSheets={plan ? [{ name: 'Phases', rows: [['Phase', 'Flow', 'Sat flow', 'y', 'Eff. green s', 'Actual green s', 'x', 'Delay s/veh', 'LOS'], ...s.phases.map((p, i) => [p[0], num(p[1]), num(p[2]) * num(p[3]), +plan!.y[i].toFixed(3), +plan!.effectiveGreen[i].toFixed(1), +plan!.actualGreen[i].toFixed(1), +plan!.x[i].toFixed(3), Number.isFinite(plan!.delay[i]) ? +plan!.delay[i].toFixed(1) : 'over capacity', losFromThresholds(plan!.delay[i], bandObjs)])] }] : []}
      >
        {plan && (<>
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="border-b text-right text-xs text-slate-500"><th className="py-1 text-left">Phase</th><th>y</th><th>Eff. green (s)</th><th>Actual green (s)</th><th>x</th><th>Delay (s/veh)</th><th>LOS</th></tr></thead>
            <tbody>{s.phases.map((p, i) => <tr key={i} className="border-b border-navy-950/[0.06] text-right tabular-nums"><td className="py-1 text-left">{p[0]}</td><td>{fmt(plan!.y[i], 3)}</td><td>{fmt(plan!.effectiveGreen[i], 1)}</td><td>{fmt(plan!.actualGreen[i], 1)}</td><td className={plan!.x[i] > 0.9 ? 'text-bad' : ''}>{fmt(plan!.x[i], 3)}</td><td>{fmt(plan!.delay[i], 1)}</td><td className="font-medium">{losFromThresholds(plan!.delay[i], bandObjs)}</td></tr>)}</tbody>
          </table></div>
          <div>
            <p className="mb-1 text-xs text-slate-500">Phase diagram (one cycle)</p>
            <div className="space-y-1">
              {s.phases.map((p, i) => {
                // Each phase: green, then amber, then an equal share of all-red so the phases fill the cycle.
                const C = plan!.cycle;
                const allRed = Math.max(0, (C - plan!.actualGreen.reduce((a, g) => a + g, 0) - num(s.amber) * s.phases.length) / s.phases.length);
                let start = 0;
                for (let k = 0; k < i; k++) start += plan!.actualGreen[k] + num(s.amber) + allRed;
                return (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <span className="w-24 truncate text-slate-600">{p[0]}</span>
                    <div className="relative h-5 flex-1 overflow-hidden rounded bg-rose-200">
                      <div className="absolute inset-y-0" style={{ left: `${(start / C) * 100}%`, width: `${(Math.max(0, plan!.actualGreen[i]) / C) * 100}%`, background: PALETTE[2] }} />
                      <div className="absolute inset-y-0 bg-amber-400" style={{ left: `${((start + plan!.actualGreen[i]) / C) * 100}%`, width: `${(num(s.amber) / C) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
              <div className="flex gap-3 pl-26 text-[10px] text-slate-500"><span className="inline-flex items-center gap-1"><i className="ink-mark inline-block h-2 w-3 rounded" style={{ background: PALETTE[2] }} /> green</span><span className="inline-flex items-center gap-1"><i className="ink-mark inline-block h-2 w-3 rounded bg-amber-400" /> amber</span><span className="inline-flex items-center gap-1"><i className="ink-mark inline-block h-2 w-3 rounded bg-rose-200" /> red / all-red</span><span>0 → {fmt(plan.cycle, 0)} s</span></div>
            </div>
          </div>
        </>)}
      </ResultCard>}
    />
  );
}
