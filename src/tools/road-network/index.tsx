import { ToolPage } from '../../components/ToolPage';
import { NumberField, CellInput } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, BAD, GOOD, MUSTARD, WARN } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { assign, type Link } from '../../sim/models';
import { fmt, num } from '../../lib/format';

// A small town network: two origins (housing), one destination (CBD), a bypass and a bridge.
const NODES: Record<string, [number, number]> = { A: [60, 80], B: [60, 260], C: [300, 60], D: [300, 280], E: [520, 170], F: [700, 170] };
const LINKS0 = [
  { from: 'A', to: 'C', t0: '6', cap: '1800', name: 'Canal Road north' },
  { from: 'B', to: 'D', t0: '6', cap: '1800', name: 'Ring road south' },
  { from: 'A', to: 'B', t0: '4', cap: '1200', name: 'Link road' },
  { from: 'C', to: 'E', t0: '8', cap: '2400', name: 'Main boulevard' },
  { from: 'D', to: 'E', t0: '7', cap: '1600', name: 'Bazaar road' },
  { from: 'C', to: 'D', t0: '3', cap: '1000', name: 'Cross street' },
  { from: 'E', to: 'F', t0: '4', cap: '3600', name: 'Bridge to CBD' },
  { from: 'D', to: 'F', t0: '14', cap: '2000', name: 'Bypass' },
];

export default function RoadNetwork() {
  const [s, set, reset] = usePersisted('road-network', { links: LINKS0, dA: '2200', dB: '1800' });
  const links: Link[] = s.links.map((l) => ({ from: l.from, to: l.to, t0: Math.max(0.1, num(l.t0)), cap: Math.max(1, num(l.cap)) }));
  const od = [{ from: 'A', to: 'F', demand: num(s.dA) }, { from: 'B', to: 'F', demand: num(s.dB) }];
  const r = assign(links, od, 150);
  const totalVHT = r.flow.reduce((a, f, i) => a + (f * r.time[i]) / 60, 0);
  const pathTime = (p: number[]) => p.reduce((a, i) => a + r.time[i], 0);
  const W = 760, H = 340, maxF = Math.max(...r.flow, 1);
  const upd = (i: number, k: 't0' | 'cap', v: string) => set({ ...s, links: s.links.map((l, j) => (j === i ? { ...l, [k]: v } : l)) });
  return (
    <ToolPage id="road-network" onReset={reset}
      intro="See how traffic spreads over a road network. Two housing areas send peak-hour trips to the CBD; drivers pick the fastest route, roads slow down as they fill (BPR curve), and the model settles where no driver can save time by switching (user equilibrium). Close a road (set its capacity very low) or widen one to see where traffic moves."
      inputs={<>
        <NumberField label="Peak trips from A to the CBD" unit="veh/h" value={s.dA} onChange={(v) => set({ ...s, dA: v })} />
        <NumberField label="Peak trips from B to the CBD" unit="veh/h" value={s.dB} onChange={(v) => set({ ...s, dB: v })} />
        <div className="space-y-1.5">
          <div className="grid grid-cols-[1fr_64px_72px] gap-2 text-xs text-slate-500"><span>Road</span><span>Free time (min)</span><span>Capacity (veh/h)</span></div>
          {s.links.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_64px_72px] items-center gap-2">
              <span className="truncate text-sm text-navy-950">{l.name} <span className="font-mono text-[11px] text-slate-400">{l.from}→{l.to}</span></span>
              <CellInput ariaLabel={`${l.name} free time`} value={l.t0} onChange={(v) => upd(i, 't0', v)} />
              <CellInput ariaLabel={`${l.name} capacity`} value={l.cap} onChange={(v) => upd(i, 'cap', v)} />
            </div>
          ))}
        </div>
      </>}
      result={<>
        <Figure title="Equilibrium flows" note="line width = flow · colour = volume/capacity" w={W} h={H} label="Network diagram with link flows">
          {links.map((l, i) => {
            const [x1, y1] = NODES[l.from], [x2, y2] = NODES[l.to];
            const vc = r.vc[i]; const col = vc > 1 ? BAD : vc > 0.8 ? WARN : GOOD;
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
            return (
              <g key={i}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={2 + (r.flow[i] / maxF) * 14} strokeLinecap="round" opacity={0.85} />
                <rect x={mx - 34} y={my - 18} width={68} height={30} rx={3} fill="#fff" stroke="rgba(11,11,12,0.12)" />
                <text x={mx} y={my - 5} textAnchor="middle" style={lblInk}>{fmt(r.flow[i], 0)}</text>
                <text x={mx} y={my + 8} textAnchor="middle" style={lbl}>v/c {fmt(vc, 2)}</text>
              </g>
            );
          })}
          {Object.entries(NODES).map(([n, [x, y]]) => <g key={n}><circle cx={x} cy={y} r={14} fill={n === 'F' ? MUSTARD : '#fff'} stroke={INK} strokeWidth={1.5} /><text x={x} y={y + 4} textAnchor="middle" style={lblInk}>{n}</text></g>)}
          <text x={60} y={40} textAnchor="middle" style={lbl}>housing A</text><text x={60} y={300} textAnchor="middle" style={lbl}>housing B</text><text x={700} y={140} textAnchor="middle" style={lbl}>CBD</text>
        </Figure>
        <ResultCard title="Network assignment" fileName="fpro-road-network"
          inputs={[{ label: 'Trips A→CBD', value: s.dA }, { label: 'Trips B→CBD', value: s.dB }, ...s.links.map((l) => ({ label: l.name, value: `${l.t0} min, ${l.cap} veh/h` }))]}
          results={[
            { label: 'Travel time A → CBD', value: pathTime(r.routes[0]), unit: 'min', digits: 1, primary: true },
            { label: 'Travel time B → CBD', value: pathTime(r.routes[1]), unit: 'min', digits: 1, primary: true },
            { label: 'Total vehicle-hours', value: totalVHT, unit: 'veh-h', digits: 0 },
            ...s.links.map((l, i) => ({ label: l.name, value: r.flow[i], unit: `veh/h · v/c ${fmt(r.vc[i], 2)} · ${fmt(r.time[i], 1)} min`, digits: 0, tone: (r.vc[i] > 1 ? 'bad' : undefined) as 'bad' | undefined })),
          ]}
          method="Static user-equilibrium traffic assignment by the method of successive averages with BPR link delay"
          formula={['t = t0 (1 + 0.15 (v / c)^4)', 'each iteration: all-or-nothing on current times, then flow ← flow + (aux - flow) / k']}
          sources={[formulaSource('Wardrop user equilibrium; BPR function (Bureau of Public Roads 1964); MSA')]}
          assumptions={['A small illustrative network; use a travel demand model (e.g. in QGIS with AequilibraE) for a real city.', 'Peak hour, cars only, no junction delay.']}
        />
      </>}
    />
  );
}
