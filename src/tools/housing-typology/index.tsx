import { ToolPage } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, lbl, lblInk, INK, MUSTARD } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { fmt, num } from '../../lib/format';

// Geometry-only typologies: plot sizes and storeys are inputs the user can edit; density follows from them.
const TYPES = [
  { id: 'detached', name: 'Detached house', plot: '10', units: '1', storeys: '2', cover: '60', share: '55', note: 'Single family plot; most common scheme housing' },
  { id: 'row', name: 'Row / terrace house', plot: '5', units: '1', storeys: '2', cover: '75', share: '60', note: 'Shared side walls, narrow frontage' },
  { id: 'cluster', name: 'Cluster / courtyard', plot: '3', units: '1', storeys: '2', cover: '70', share: '58', note: 'Small plots around shared courts; low-cost schemes' },
  { id: 'walkup', name: 'Walk-up apartments', plot: '40', units: '24', storeys: '4', cover: '50', share: '50', note: 'G+3 blocks without lifts' },
  { id: 'midrise', name: 'Mid-rise apartments', plot: '80', units: '90', storeys: '10', cover: '40', share: '50', note: 'Lifts, parking needed' },
];

export default function HousingTypology() {
  const marla = useSettings((s) => s.marlaSqft);
  const [s, set, reset] = usePersisted('housing-typology', { types: TYPES, hh: '6.4' });
  const hh = num(s.hh);
  const rows = s.types.map((t) => {
    const plotSqft = num(t.plot) * marla;
    const perAcreNet = 43560 / plotSqft * num(t.units);
    const perAcreGross = perAcreNet * (num(t.share) / 100);
    const far = (num(t.cover) / 100) * num(t.storeys);
    return { ...t, perAcreNet, perAcreGross, pp: perAcreGross * hh, far };
  });
  const max = Math.max(...rows.map((r) => r.perAcreGross), 1);
  const upd = (i: number, k: string, v: string) => set({ ...s, types: s.types.map((t, j) => (j === i ? { ...t, [k]: v } : t)) });
  const W = 760, H = 280, colW = 140;
  return (
    <ToolPage id="housing-typology" onReset={reset} wide
      intro="Compare housing types side by side: plot size, storeys and coverage give dwellings per acre, people per acre and FAR. Use it to pick a mix that meets a density target. All values are editable assumptions for comparison, not bylaw limits; check each type with the Building Envelope Checker."
      inputs={null}
      result={<div className="space-y-6">
        <div className="max-w-xs"><NumberField label="Persons per household" unit="persons" value={s.hh} onChange={(v) => set({ ...s, hh: v })} help="Take it from the census for your district" /></div>
        <Figure title="Types compared" note="elevation silhouettes at a common scale · bar = dwellings per gross acre" w={W} h={H} label="Elevations of housing types and density bars">
          <line x1={10} y1={200} x2={W - 10} y2={200} stroke={INK} />
          {rows.map((r, i) => {
            const x = 20 + i * (colW + 10), st = Math.min(14, num(r.storeys)), fh = 11, bw = Math.min(colW - 30, 30 + Math.sqrt(num(r.plot)) * 8);
            return (
              <g key={r.id}>
                {Array.from({ length: st }, (_, k) => <rect key={k} x={x + (colW - bw) / 2} y={200 - (k + 1) * fh} width={bw} height={fh} fill={k === st - 1 ? 'rgba(242,185,43,0.35)' : 'rgba(242,185,43,0.15)'} stroke={INK} strokeWidth={0.6} />)}
                <text x={x + colW / 2} y={218} textAnchor="middle" style={lblInk}>{r.name.split(' ')[0]}</text>
                <rect x={x + 10} y={232} width={((colW - 20) * r.perAcreGross) / max} height={10} fill={MUSTARD} />
                <text x={x + 10} y={258} style={lbl}>{fmt(r.perAcreGross, 0)} du/ac · FAR {fmt(r.far, 1)}</text>
              </g>
            );
          })}
        </Figure>
        <section className="overflow-x-auto rounded-2xl border border-navy-950/[0.08] bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr className="text-left text-xs text-slate-500">{['Type', 'Plot (marla)', 'Units per plot', 'Storeys', 'Coverage %', 'Plots share of gross %', 'du/acre net', 'du/acre gross', 'persons/acre', 'FAR'].map((h) => <th key={h} className="px-3 py-2 font-normal">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className="border-t border-navy-950/[0.06]">
                  <td className="px-3 py-2"><div className="text-navy-950">{r.name}</div><div className="text-xs text-slate-500">{r.note}</div></td>
                  {(['plot', 'units', 'storeys', 'cover', 'share'] as const).map((k) => <td key={k} className="w-24 px-2 py-2"><input aria-label={`${r.name} ${k}`} value={s.types[i][k]} onChange={(e) => upd(i, k, e.target.value)} className="num h-8 w-full rounded-lg border border-navy-950/[0.14] px-2 text-right" /></td>)}
                  <td className="num px-3 text-right">{fmt(r.perAcreNet, 1)}</td><td className="num px-3 text-right font-medium">{fmt(r.perAcreGross, 1)}</td><td className="num px-3 text-right">{fmt(r.pp, 0)}</td><td className="num px-3 text-right">{fmt(r.far, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <ResultCard title="Housing typologies" fileName="fpro-typology"
          inputs={[{ label: 'Persons per household', value: s.hh }, ...rows.map((r) => ({ label: r.name, value: `${r.plot} marla, ${r.units} units, ${r.storeys} storeys` }))]}
          results={rows.map((r) => ({ label: r.name, value: r.perAcreGross, unit: `du per gross acre · ${fmt(r.pp, 0)} persons/acre`, digits: 1 }))}
          method="Density from plot size, units per plot and the share of gross area in plots"
          formula={['du/acre net = 43,560 / plot sq ft x units per plot', 'du/acre gross = net x plots share of gross area', 'FAR ≈ coverage x storeys']}
          sources={[formulaSource('Density arithmetic')]}
          assumptions={['Coverage, storeys and plot shares here are comparison assumptions, not regulations.', 'Apartment parking and open space reduce the plot share; adjust it.']}
        />
      </div>}
    />
  );
}
