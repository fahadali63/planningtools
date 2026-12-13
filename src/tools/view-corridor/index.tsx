import { Plus, Trash2 } from 'lucide-react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, CellInput, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, Person, lbl, lblInk, INK, MUSTARD, BAD, GOOD, FAINT } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { fmt, num } from '../../lib/format';

/** Height a building at distance d may reach without cutting the sight line from eye (height e) to a point at distance D, height T. */
export function allowedHeight(e: number, T: number, D: number, d: number) { return e + ((T - e) * d) / D; }

export default function ViewCorridor() {
  const [s, set, reset] = usePersisted('view-corridor', { eye: '5.5', dist: '800', target: '120', targetName: 'Minaret top', obs: [{ d: '200', h: '40' }, { d: '450', h: '70' }] });
  const err = validateNumber(s.eye, { min: 0 }) || validateNumber(s.dist, { min: 1 }) || validateNumber(s.target, { min: 0 }) || s.obs.map((o) => validateNumber(o.d, { min: 0 }) || validateNumber(o.h, { min: 0 })).find(Boolean) || null;
  const e = num(s.eye), D = num(s.dist), T = num(s.target);
  const rows = s.obs.map((o) => { const d = num(o.d), h = num(o.h); const a = allowedHeight(e, T, D, d); return { d, h, a, ok: d >= D || h <= a }; });
  const blocked = rows.filter((r) => !r.ok);

  const W = 800, H = 340, x0 = 50, x1 = W - 60, g = H - 50;
  const kx = (x1 - x0) / D, kz = Math.min((g - 40) / Math.max(T, ...rows.map((r) => r.h), 1), kx * 3);
  return (
    <ToolPage id="view-corridor" onReset={reset}
      intro="Check whether new buildings would block a protected view, for example of a minaret, a dome or a gateway from a public square. Enter the viewpoint, the landmark and the buildings in between; the section shows the sight line and the height each site may reach."
      inputs={<>
        <FieldGroup title="View">
          <NumberField label="Eye height" unit="ft" value={s.eye} onChange={(v) => set({ ...s, eye: v })} />
          <NumberField label="Distance to landmark" unit="ft" value={s.dist} onChange={(v) => set({ ...s, dist: v })} />
          <NumberField label="Height of landmark point" unit="ft" value={s.target} onChange={(v) => set({ ...s, target: v })} help="The top, or the lowest point that must stay visible" />
        </FieldGroup>
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_1fr_32px] gap-2 text-xs text-slate-500"><span>Distance from viewer (ft)</span><span>Building height (ft)</span></div>
          {s.obs.map((o, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_32px] gap-2">
              <CellInput ariaLabel="Distance" value={o.d} onChange={(v) => set({ ...s, obs: s.obs.map((x, j) => (j === i ? { ...x, d: v } : x)) })} />
              <CellInput ariaLabel="Height" value={o.h} onChange={(v) => set({ ...s, obs: s.obs.map((x, j) => (j === i ? { ...x, h: v } : x)) })} />
              <button type="button" aria-label="Remove" onClick={() => set({ ...s, obs: s.obs.filter((_, j) => j !== i) })} className="grid h-9 place-items-center text-slate-400 hover:text-[#b3261e]"><Trash2 size={14} strokeWidth={1.5} /></button>
            </div>
          ))}
          <button type="button" onClick={() => set({ ...s, obs: [...s.obs, { d: '', h: '' }] })} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm hover:bg-slate-100"><Plus size={15} strokeWidth={1.5} /> Add building</button>
        </div>
      </>}
      result={<>
        {!err && (
          <Figure title="Sight-line section" note={blocked.length ? `${blocked.length} building(s) block the view` : 'view clear'} w={W} h={H} label="Section showing the sight line from the viewer to the landmark and buildings in between">
            <line x1={0} y1={g} x2={W} y2={g} stroke={INK} />
            <polygon points={`${x0},${g - e * kz} ${x0 + D * kx},${g - T * kz} ${x0 + D * kx},${g} ${x0},${g}`} fill="rgba(110,110,118,0.10)" />
            <line x1={x0} y1={g - e * kz} x2={x0 + D * kx} y2={g - T * kz} stroke={MUSTARD} strokeWidth={1.5} />
            <Person x={x0} y={g} h={Math.max(14, e * kz)} />
            <rect x={x0 + D * kx - 6} y={g - T * kz} width={12} height={T * kz} fill={INK} />
            <text x={x0 + D * kx} y={g - T * kz - 8} textAnchor="middle" style={lblInk}>{s.targetName} {T} ft</text>
            {rows.map((r, i) => r.d < D && (
              <g key={i}>
                <rect x={x0 + r.d * kx - 14} y={g - r.h * kz} width={28} height={r.h * kz} fill={r.ok ? FAINT : 'rgba(165,14,39,0.18)'} stroke={r.ok ? INK : BAD} strokeWidth={0.75} />
                <line x1={x0 + r.d * kx - 20} y1={g - r.a * kz} x2={x0 + r.d * kx + 20} y2={g - r.a * kz} stroke={r.ok ? GOOD : BAD} strokeDasharray="3 2" />
                <text x={x0 + r.d * kx} y={g + 16} textAnchor="middle" style={lbl}>{fmt(r.d, 0)}</text>
                <text x={x0 + r.d * kx + 22} y={g - r.a * kz + 4} style={{ ...lbl, fill: r.ok ? GOOD : BAD }}>max {fmt(r.a, 0)}</text>
              </g>
            ))}
            <text x={x0} y={H - 10} style={lbl}>distances from viewer in ft · dashed = height the sight line allows</text>
          </Figure>
        )}
        <ResultCard title="View corridor" fileName="fpro-view-corridor" error={err}
          inputs={[{ label: 'Eye height', value: `${s.eye} ft` }, { label: 'Landmark', value: `${s.targetName}, ${s.target} ft at ${s.dist} ft` }, ...s.obs.map((o, i) => ({ label: `Building ${i + 1}`, value: `${o.h} ft at ${o.d} ft` }))]}
          results={[
            { label: 'View', value: blocked.length ? 'Blocked' : 'Clear', primary: true, tone: blocked.length ? 'bad' : 'good' },
            ...rows.map((r, i) => ({ label: `Building ${i + 1}: allowed height at ${fmt(r.d, 0)} ft`, value: r.a, unit: `ft · proposed ${fmt(r.h, 0)} ft`, digits: 1, tone: (r.ok ? 'good' : 'bad') as 'good' | 'bad' })),
          ]}
          method="Straight sight line between the eye and the landmark point (similar triangles)"
          formula={['allowed height at distance d = eye + (landmark height - eye) x d / distance to landmark']}
          sources={[formulaSource('Sight-line geometry')]}
          assumptions={['Flat ground between viewer and landmark; add the ground level difference to heights if not.', 'Checks one viewpoint and one line; a protected view cone needs several lines.', 'Earth curvature is ignored (negligible under 1 km).']}
        />
      </>}
    />
  );
}
