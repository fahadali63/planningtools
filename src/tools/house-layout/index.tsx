import { Plus, Trash2 } from 'lucide-react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, CellInput, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, missingSource } from '../../components/SourceBadge';
import { Figure, Dim, lbl, lblInk, INK, MUSTARD, FAINT } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { buildingEnvelope } from '../../calc/rules';
import { sqftToLdaMarla } from '../../calc/units';
import { RULES } from '../../data/library';
import { citeRule } from '../../data/types';
import { fmt, num } from '../../lib/format';

interface Room { name: string; w: string; d: string; floor: string }
const ROOMS: Room[] = [
  { name: 'Drawing room', w: '14', d: '16', floor: '0' }, { name: 'Lounge / dining', w: '16', d: '18', floor: '0' }, { name: 'Kitchen', w: '10', d: '12', floor: '0' },
  { name: 'Bedroom 1 + bath', w: '14', d: '16', floor: '0' }, { name: 'Stair', w: '8', d: '16', floor: '0' }, { name: 'Car porch', w: '12', d: '18', floor: '0' },
  { name: 'Bedroom 2 + bath', w: '14', d: '16', floor: '1' }, { name: 'Bedroom 3 + bath', w: '14', d: '16', floor: '1' }, { name: 'TV lounge', w: '14', d: '16', floor: '1' },
];

/** Shelf packing: rooms placed left to right in rows inside the footprint width. */
export function pack(rooms: { w: number; d: number }[], W: number) {
  let x = 0, y = 0, rowD = 0;
  return rooms.map((r) => {
    if (x + r.w > W + 1e-9 && x > 0) { x = 0; y += rowD; rowD = 0; }
    const p = { x, y, w: r.w, d: r.d };
    x += r.w; rowD = Math.max(rowD, r.d);
    return p;
  });
}

export default function HouseLayout() {
  const marla = useSettings((s) => s.marlaSqft);
  const [s, set, reset] = usePersisted('house-layout', { size: '10', frontage: '35', road: '30', rooms: ROOMS, circ: '15' });
  const err = validateNumber(s.size, { min: 1 }) || validateNumber(s.frontage, { min: 5 }) || validateNumber(s.circ, { min: 0, max: 50 });
  const sqft = num(s.size) * marla, W = num(s.frontage), D = sqft / Math.max(W, 1);
  const env = err ? null : buildingEnvelope(RULES, sqft, sqftToLdaMarla(sqft), num(s.road), 'residential', 'approved_scheme');
  const v = env?.values;
  const f = v?.building_line_ft ?? 0, rr = v?.rear_ft ?? 0, sd = v?.side_ft ?? 0;
  const sides = v?.side_note && /both/i.test(v.side_note) ? 2 : sd ? 1 : 0;
  const bw = Math.max(0, W - sides * sd), bd = Math.max(0, D - f - rr);
  const cov = v?.max_coverage_pct ?? null;
  const allowed = cov !== null ? Math.min(bw * bd, (sqft * cov) / 100) : bw * bd;
  const floors = [...new Set(s.rooms.map((r) => r.floor))].sort();
  const circ = num(s.circ) / 100;
  const byFloor = floors.map((fl) => { const rs = s.rooms.filter((r) => r.floor === fl).map((r) => ({ ...r, a: num(r.w) * num(r.d) })); const net = rs.reduce((a, r) => a + r.a, 0); return { fl, rs, net, gross: net * (1 + circ) }; });
  const upd = (i: number, p: Partial<Room>) => set({ ...s, rooms: s.rooms.map((r, j) => (j === i ? { ...r, ...p } : r)) });

  const VW = 760, VH = 480, pad = 50;
  const k = Math.min((VW - 3 * pad) / 2 / Math.max(W, 1), (VH - 2 * pad) / Math.max(D, 1));
  return (
    <ToolPage id="house-layout" onReset={reset}
      intro="Plan a house on a plot: list the rooms with sizes and floors, and see whether they fit inside the buildable footprint that the LDA bylaws allow. Rooms are laid out as blocks inside the footprint (a fit test, not an architectural plan); totals include an allowance for walls and circulation."
      inputs={<>
        <FieldGroup title="Plot">
          <NumberField label="Plot size" unit="marla" value={s.size} onChange={(x) => set({ ...s, size: x })} />
          <NumberField label="Frontage" unit="ft" value={s.frontage} onChange={(x) => set({ ...s, frontage: x })} />
          <NumberField label="Road ROW" unit="ft" value={s.road} onChange={(x) => set({ ...s, road: x })} />
          <NumberField label="Walls and circulation" unit="%" value={s.circ} onChange={(x) => set({ ...s, circ: x })} help="Typical value, verify" />
        </FieldGroup>
        <div className="space-y-1.5">
          <div className="grid grid-cols-[1fr_52px_52px_52px_28px] gap-1.5 text-xs text-slate-500"><span>Room</span><span>W ft</span><span>D ft</span><span>Floor</span></div>
          {s.rooms.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_52px_52px_52px_28px] items-center gap-1.5">
              <input aria-label="Room name" value={r.name} onChange={(e) => upd(i, { name: e.target.value })} className="h-8 min-w-0 rounded-lg border border-navy-950/[0.14] px-2 text-sm" />
              <CellInput ariaLabel="Width" value={r.w} onChange={(x) => upd(i, { w: x })} />
              <CellInput ariaLabel="Depth" value={r.d} onChange={(x) => upd(i, { d: x })} />
              <CellInput ariaLabel="Floor" value={r.floor} onChange={(x) => upd(i, { floor: x })} />
              <button type="button" aria-label="Remove room" onClick={() => set({ ...s, rooms: s.rooms.filter((_, j) => j !== i) })} className="grid h-8 place-items-center text-slate-400 hover:text-[#b3261e]"><Trash2 size={14} strokeWidth={1.5} /></button>
            </div>
          ))}
          <button type="button" onClick={() => set({ ...s, rooms: [...s.rooms, { name: 'Room', w: '12', d: '12', floor: '0' }] })} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm hover:bg-slate-100"><Plus size={15} strokeWidth={1.5} /> Add room</button>
        </div>
      </>}
      result={<>
        {env && (
          <Figure title="Room blocks on each floor" note={`footprint ${fmt(bw, 0)} x ${fmt(bd, 0)} ft · ground 0, first 1`} w={VW} h={VH} label="Floor plans with room blocks inside the buildable footprint">
            {byFloor.slice(0, 2).map((fl, n) => {
              const ox = pad + n * ((VW - pad) / 2), oy = pad;
              const fx = ox + (sides === 2 ? sd : 0) * k, fy = oy + rr * k;
              const scale = Math.sqrt(1 + circ);
              const placed = pack(fl.rs.map((r) => ({ w: num(r.w) * scale, d: num(r.d) * scale })), bw);
              const over = placed.some((p) => p.y + p.d > bd + 1e-6);
              return (
                <g key={fl.fl}>
                  <rect x={ox} y={oy} width={W * k} height={D * k} fill="#fff" stroke={INK} strokeWidth={1.25} />
                  <rect x={fx} y={fy} width={bw * k} height={bd * k} fill={FAINT} stroke={MUSTARD} strokeDasharray="4 3" />
                  {placed.map((p, i) => (
                    <g key={i}>
                      <rect x={fx + p.x * k} y={fy + p.y * k} width={p.w * k} height={p.d * k} fill={p.y + p.d > bd ? 'rgba(165,14,39,0.15)' : 'rgba(110,110,118,0.22)'} stroke={INK} strokeWidth={0.75} />
                      {p.w * k > 46 && <text x={fx + (p.x + p.w / 2) * k} y={fy + (p.y + p.d / 2) * k + 3} textAnchor="middle" style={{ ...lbl, fontSize: 9 }}>{fl.rs[i].name.slice(0, 12)}</text>}
                    </g>
                  ))}
                  <text x={ox} y={oy - 10} style={lblInk}>Floor {fl.fl}: {fmt(fl.gross, 0)} of {fmt(allowed, 0)} sq ft {over ? '· does not fit' : ''}</text>
                  <text x={ox + (W * k) / 2} y={oy + D * k + 16} textAnchor="middle" style={lbl}>road side</text>
                  {n === 0 && <Dim x1={ox} y1={oy + D * k + 30} x2={ox + W * k} y2={oy + D * k + 30} text={`${fmt(W, 0)} ft`} side={-1} offset={20} />}
                </g>
              );
            })}
          </Figure>
        )}
        <ResultCard title="House fit check" fileName="fpro-house-layout" error={err}
          inputs={[{ label: 'Plot', value: `${s.size} marla, ${s.frontage} ft frontage` }, ...s.rooms.map((r) => ({ label: r.name, value: `${r.w} x ${r.d} ft, floor ${r.floor}` }))]}
          results={env ? [
            { label: 'Ground coverage allowed', value: allowed, dim: 'area', digits: 0, primary: true },
            ...byFloor.map((fl) => ({ label: `Floor ${fl.fl} gross (rooms + ${s.circ}%)`, value: fl.gross, dim: 'area' as const, digits: 0, primary: true, tone: (fl.gross <= allowed ? 'good' : 'bad') as 'good' | 'bad' })),
            { label: 'Total covered area', value: byFloor.reduce((a, fl) => a + fl.gross, 0), dim: 'area', digits: 0 },
            { label: 'Buildable footprint (setbacks)', value: `${fmt(bw, 1)} x ${fmt(bd, 1)}`, unit: 'ft' },
          ] : []}
          method="Room areas plus a wall and circulation allowance, compared with the coverage allowed by setbacks and the coverage cap"
          formula={['gross floor area = sum(room W x D) x (1 + allowance)', 'allowed = min(footprint inside setbacks, coverage % x plot)']}
          sources={[...(env?.setbackRule ? [citeRule(env.setbackRule)] : [missingSource('Setbacks')]), ...(env?.envelopeRule ? [citeRule(env.envelopeRule)] : [missingSource('Coverage')]), formulaSource('Area schedule; shelf packing for the block diagram')]}
          assumptions={['The block diagram only tests fit; it is not a room layout.', 'Upper floors may cantilever or have different limits; check FAR and storeys with Building Envelope Checker.']}
        />
      </>}
    />
  );
}
