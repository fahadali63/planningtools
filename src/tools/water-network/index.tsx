import { ToolPage } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { SeriesInput } from '../../components/SeriesInput';
import { Figure, lbl, lblInk, INK, MUSTARD, BAD, GOOD, WATER } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { hazenWilliams } from '../../calc/stats2';
import { fmt, num } from '../../lib/format';

const SAMPLE = 'P1, 400, 200, 30, 0\nP2, 350, 150, 18, 2\nP3, 300, 150, 12, -1\nP4, 250, 100, 6, 1\nP5, 200, 100, 3, 0';

export default function WaterNetwork() {
  const [s, set, reset] = usePersisted('water-network', { data: SAMPLE, head: '30', C: '130', vmin: '0.6', vmax: '2.5', pmin: '10' });
  const pipes = s.data.trim().split(/\r?\n/).map((l) => l.split(',').map((x) => x.trim())).filter((r) => r.length >= 4 && r.slice(1, 4).every((x) => Number.isFinite(Number(x))))
    .map((r) => ({ id: r[0], L: Number(r[1]), D: Number(r[2]), Q: Number(r[3]), dz: Number(r[4] ?? 0) || 0 }));
  const C = num(s.C), vmin = num(s.vmin), vmax = num(s.vmax), pmin = num(s.pmin);
  const err = !pipes.length ? 'Enter pipes in order from the source: id, length m, diameter mm, flow L/s, ground rise m.' : pipes.some((p) => p.D <= 0 || p.L <= 0) ? 'Length and diameter must be above zero.' : null;
  let pressure = num(s.head);
  const res = pipes.map((p) => {
    const A = Math.PI * (p.D / 1000) ** 2 / 4, Qm = p.Q / 1000;
    const v = Qm / A, hf = hazenWilliams(p.L, Qm, C, p.D / 1000);
    pressure = pressure - hf - p.dz;
    return { ...p, v, hf, hfPerKm: (hf / p.L) * 1000, end: pressure };
  });
  const W = 680, H = 260, x0 = 50, y0 = 210, totL = res.reduce((a, p) => a + p.L, 0) || 1, maxP = Math.max(num(s.head), ...res.map((r) => r.end), 1);
  let cx = x0;
  return (
    <ToolPage id="water-network" onReset={reset}
      intro="Check a water supply main pipe by pipe, from the source (tubewell, overhead tank) to the tail end: velocity in each pipe, friction loss by Hazen-Williams, and the residual pressure left at the end of each length. Pipes are entered in order along one path."
      inputs={<>
        <SeriesInput label="Pipes in order: id, length m, diameter mm, flow L/s, ground rise m" value={s.data} onChange={(v) => set({ ...s, data: v })} rows={8} help={`${pipes.length} pipes read`} />
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Head at source" unit="m" value={s.head} onChange={(v) => set({ ...s, head: v })} />
          <NumberField label="Hazen-Williams C" unit="" value={s.C} onChange={(v) => set({ ...s, C: v })} help="130-140 HDPE/uPVC, 100 old CI" />
          <NumberField label="Min velocity" unit="m/s" value={s.vmin} onChange={(v) => set({ ...s, vmin: v })} help="Typical value, verify" />
          <NumberField label="Max velocity" unit="m/s" value={s.vmax} onChange={(v) => set({ ...s, vmax: v })} help="Typical value, verify" />
          <NumberField label="Min residual pressure" unit="m" value={s.pmin} onChange={(v) => set({ ...s, pmin: v })} help="Typical value, verify" />
        </div>
      </>}
      result={<>
        {!err && (
          <Figure title="Hydraulic grade line" note="pressure head along the main" w={W} h={H} label="Pressure along the pipeline">
            <line x1={x0} y1={y0} x2={W - 20} y2={y0} stroke={INK} />
            <line x1={x0} y1={y0 - (pmin / maxP) * 170} x2={W - 20} y2={y0 - (pmin / maxP) * 170} stroke={BAD} strokeDasharray="4 4" />
            <text x={W - 22} y={y0 - (pmin / maxP) * 170 - 5} textAnchor="end" style={{ ...lbl, fill: BAD }}>min {pmin} m</text>
            {(() => { let p0 = num(s.head); return res.map((r) => { const x1 = cx, x2 = cx + (r.L / totL) * 590; const el = <g key={r.id}><line x1={x1} y1={y0 - (p0 / maxP) * 170} x2={x2} y2={y0 - (r.end / maxP) * 170} stroke={r.end < pmin ? BAD : WATER} strokeWidth={2} /><line x1={x1} y1={y0} x2={x2} y2={y0} stroke={r.v < vmin || r.v > vmax ? MUSTARD : INK} strokeWidth={Math.max(2, r.D / 40)} /><text x={(x1 + x2) / 2} y={y0 + 16} textAnchor="middle" style={lbl}>{r.id} · {r.D}</text><text x={x2} y={y0 - (r.end / maxP) * 170 - 6} textAnchor="middle" style={r.end < pmin ? { ...lbl, fill: BAD } : lblInk}>{fmt(r.end, 1)}</text></g>; cx = x2; p0 = r.end; return el; }); })()}
            <text x={x0} y={y0 - 176} style={lbl}>{s.head} m at source</text>
            <text x={x0} y={H - 8} style={{ ...lbl, fill: GOOD }}>mustard pipe = velocity outside {vmin}-{vmax} m/s</text>
          </Figure>
        )}
        <ResultCard title="Water main check" fileName="fpro-water-network" error={err}
          inputs={[{ label: 'Pipes', value: pipes.length }, { label: 'Source head', value: `${s.head} m` }, { label: 'C', value: s.C }]}
          results={err ? [] : [
            { label: 'Residual pressure at the tail', value: res[res.length - 1].end, unit: 'm', digits: 1, primary: true, tone: res[res.length - 1].end >= pmin ? 'good' : 'bad' },
            { label: 'Total friction loss', value: res.reduce((a, p) => a + p.hf, 0), unit: 'm', digits: 2, primary: true },
            ...res.map((r) => ({ label: `${r.id}: ${r.D} mm, ${r.Q} L/s`, value: r.v, unit: `m/s · loss ${fmt(r.hf, 2)} m (${fmt(r.hfPerKm, 1)} m/km) · end ${fmt(r.end, 1)} m`, digits: 2, tone: (r.v < vmin || r.v > vmax || r.end < pmin ? 'bad' : 'good') as 'good' | 'bad' })),
          ]}
          method="Hazen-Williams friction loss along a single path; continuity for velocity"
          formula={['v = Q / (π D² / 4)', 'hf = 10.67 L Q^1.852 / (C^1.852 D^4.87)  (SI units)', 'pressure at end = pressure at start - hf - ground rise']}
          sources={[formulaSource('Hazen-Williams equation'), typicalSource('Velocity and pressure limits: common design practice, check the WASA / PHED design criteria')]}
          assumptions={['One path only; looped networks need EPANET.', 'Minor losses at bends and valves are ignored (add about 10%).', 'Flows are the peak design flows in each length.']}
        />
      </>}
    />
  );
}
