import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { NumberField, CellInput, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { Figure, Dim, Person, TreeElev, CarElev, lbl, lblInk, INK, MUTED, MUSTARD, FAINT, GOOD } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { ruleById } from '../../data/library';
import { citeRule, type Rule } from '../../data/types';
import { fmt, num } from '../../lib/format';

type Kind = 'footpath' | 'verge' | 'cycle' | 'parking' | 'lane' | 'median' | 'service' | 'drain';
const KINDS: { v: Kind; label: string }[] = [
  { v: 'footpath', label: 'Footpath' }, { v: 'verge', label: 'Green verge / trees' }, { v: 'drain', label: 'Drain' }, { v: 'cycle', label: 'Cycle track' },
  { v: 'parking', label: 'Parking lane' }, { v: 'service', label: 'Service road' }, { v: 'lane', label: 'Traffic lane' }, { v: 'median', label: 'Median' },
];
interface El { kind: Kind; w: string }
const PRESETS: Record<string, El[]> = {
  '40 ft local': [{ kind: 'footpath', w: '5' }, { kind: 'drain', w: '1.5' }, { kind: 'lane', w: '11' }, { kind: 'lane', w: '11' }, { kind: 'drain', w: '1.5' }, { kind: 'footpath', w: '10' }],
  '60 ft collector': [{ kind: 'footpath', w: '6' }, { kind: 'verge', w: '4' }, { kind: 'parking', w: '8' }, { kind: 'lane', w: '12' }, { kind: 'lane', w: '12' }, { kind: 'parking', w: '8' }, { kind: 'verge', w: '4' }, { kind: 'footpath', w: '6' }],
  '100 ft arterial': [{ kind: 'footpath', w: '6' }, { kind: 'service', w: '14' }, { kind: 'verge', w: '6' }, { kind: 'lane', w: '11' }, { kind: 'lane', w: '11' }, { kind: 'median', w: '4' }, { kind: 'lane', w: '11' }, { kind: 'lane', w: '11' }, { kind: 'verge', w: '6' }, { kind: 'service', w: '14' }, { kind: 'footpath', w: '6' }],
};

export default function StreetSection() {
  const [s, set, reset] = usePersisted('street-section', { row: '60', els: PRESETS['60 ft collector'] });
  const row = num(s.row);
  const err = validateNumber(s.row, { min: 10 }) || s.els.map((e) => validateNumber(e.w, { min: 0 })).find(Boolean) || null;
  const total = s.els.reduce((a, e) => a + (Number(e.w) || 0), 0);
  const by = (k: Kind) => s.els.filter((e) => e.kind === k).reduce((a, e) => a + (Number(e.w) || 0), 0);
  const lanes = s.els.filter((e) => e.kind === 'lane').length;
  const fpRule = ruleById('punjab-phs-2022-003') as Rule | undefined;
  const srRule = ruleById('punjab-phs-2022-004') as Rule | undefined;
  const footpaths = s.els.filter((e) => e.kind === 'footpath').map((e) => Number(e.w) || 0);
  const fpOk = row < 60 || (footpaths.length >= 2 && Math.min(...footpaths) >= 4);
  const srOk = row <= 80 || s.els.filter((e) => e.kind === 'service').length >= 2;
  const upd = (i: number, p: Partial<El>) => set({ ...s, els: s.els.map((e, j) => (j === i ? { ...e, ...p } : e)) });
  const move = (i: number, d: number) => { const a = [...s.els]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; set({ ...s, els: a }); };

  // drawing
  const W = 860, H = 300, padX = 40, ground = 210;
  const k = (W - 2 * padX) / Math.max(total, row, 1);
  let x = padX;
  const parts = s.els.map((e, i) => { const w = (Number(e.w) || 0) * k; const p = { ...e, x, w, i }; x += w; return p; });
  const level = (kind: Kind) => (kind === 'footpath' || kind === 'verge' || kind === 'median' ? ground - 8 : ground);

  return (
    <ToolPage id="street-section" onReset={reset}
      intro="Design a street cross-section element by element: footpaths, green verges, parking, cycle tracks, lanes, median and service roads. The section is drawn to scale and checked against the right of way and the library rules for footpaths and service roads."
      inputs={<>
        <NumberField label="Right of way (ROW)" unit="ft" value={s.row} onChange={(v) => set({ ...s, row: v })} />
        <div className="flex flex-wrap gap-2">
          {Object.keys(PRESETS).map((p) => <button key={p} type="button" onClick={() => set({ row: p.split(' ')[0], els: PRESETS[p] })} className="h-8 rounded-md border border-navy-950/[0.1] px-3 text-sm hover:bg-slate-100">{p}</button>)}
        </div>
        <div className="space-y-2">
          <div className="text-xs text-slate-500">Elements, left to right</div>
          {s.els.map((e, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <select aria-label="Element" value={e.kind} onChange={(ev) => upd(i, { kind: ev.target.value as Kind })} className="h-9 min-w-0 flex-1 rounded-[10px] border border-transparent bg-slate-100 px-2.5 focus:border-navy-950 focus:bg-white text-sm">
                {KINDS.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
              </select>
              <div className="w-16 shrink-0"><CellInput ariaLabel="Width ft" value={e.w} onChange={(v) => upd(i, { w: v })} /></div>
              <button type="button" aria-label="Move left" onClick={() => move(i, -1)} className="grid h-8 w-7 place-items-center text-slate-400 hover:text-navy-950"><ArrowUp size={14} strokeWidth={1.5} /></button>
              <button type="button" aria-label="Move right" onClick={() => move(i, 1)} className="grid h-8 w-7 place-items-center text-slate-400 hover:text-navy-950"><ArrowDown size={14} strokeWidth={1.5} /></button>
              <button type="button" aria-label="Remove" onClick={() => set({ ...s, els: s.els.filter((_, j) => j !== i) })} className="grid h-8 w-7 place-items-center text-slate-400 hover:text-bad"><Trash2 size={14} strokeWidth={1.5} /></button>
            </div>
          ))}
          <button type="button" onClick={() => set({ ...s, els: [...s.els, { kind: 'lane', w: '11' }] })} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm hover:bg-slate-100"><Plus size={15} strokeWidth={1.5} /> Add element</button>
        </div>
      </>}
      result={<>
        <Figure title="Cross-section" note={`${fmt(total, 1)} of ${fmt(row, 0)} ft used`} w={W} h={H} label={`Street section ${row} ft ROW with ${lanes} lanes`}>
          {/* ROW limits */}
          <line x1={padX} y1={40} x2={padX} y2={ground + 30} stroke={MUTED} strokeDasharray="4 4" />
          <line x1={padX + row * k} y1={40} x2={padX + row * k} y2={ground + 30} stroke={MUTED} strokeDasharray="4 4" />
          <Dim x1={padX} y1={30} x2={padX + row * k} y2={30} text={`ROW ${fmt(row, 0)} ft`} />
          {total > row && <rect x={padX + row * k} y={ground - 20} width={(total - row) * k} height={30} fill="rgba(165,14,39,0.12)" />}
          {/* buildings at edges */}
          <rect x={4} y={ground - 120} width={padX - 8} height={120} fill={FAINT} />
          <rect x={padX + row * k + 4} y={ground - 120} width={Math.max(0, W - padX - row * k - 8)} height={120} fill={FAINT} />
          {parts.map((p) => {
            const y = level(p.kind);
            const fill = p.kind === 'lane' || p.kind === 'service' ? '#e4e4e6' : p.kind === 'parking' ? '#f3f3f4' : p.kind === 'verge' || p.kind === 'median' ? 'rgba(47,125,79,0.12)' : p.kind === 'cycle' ? 'rgba(61,95,145,0.14)' : p.kind === 'drain' ? '#dcdce0' : 'rgba(242,92,84,0.22)';
            return (
              <g key={p.i}>
                <rect x={p.x} y={y} width={p.w} height={ground + 14 - y} fill={fill} stroke={INK} strokeWidth={0.75} />
                {p.kind === 'drain' && <rect x={p.x + p.w * 0.2} y={ground} width={p.w * 0.6} height={12} fill="#fff" stroke={INK} strokeWidth={0.75} />}
                {p.kind === 'footpath' && p.w > 14 && <Person x={p.x + p.w / 2} y={y} h={Math.min(34, 5.8 * k)} />}
                {(p.kind === 'verge' || p.kind === 'median') && p.w > 6 && <TreeElev x={p.x + p.w / 2} y={y} h={Math.min(90, 26 * k)} />}
                {(p.kind === 'lane' || p.kind === 'parking' || p.kind === 'service') && p.w > 20 && <CarElev x={p.x + p.w / 2} y={ground} w={Math.min(p.w * 0.8, 15 * k)} />}
                {p.kind === 'lane' && parts[p.i + 1]?.kind === 'lane' && <line x1={p.x + p.w} y1={ground - 1} x2={p.x + p.w} y2={ground - 1} stroke={MUSTARD} />}
                <text x={p.x + p.w / 2} y={ground + 34} textAnchor="middle" style={lblInk}>{Number(s.els[p.i].w) || 0}</text>
                {p.w > 34 && <text x={p.x + p.w / 2} y={ground + 50} textAnchor="middle" style={lbl}>{KINDS.find((o) => o.v === p.kind)!.label.split(' ')[0].toLowerCase()}</text>}
              </g>
            );
          })}
          <line x1={0} y1={ground + 14} x2={W} y2={ground + 14} stroke={INK} />
          <text x={W - padX} y={H - 8} textAnchor="end" style={lbl}>dimensions in ft · {lanes} traffic lanes · drawn to scale</text>
          {!fpOk && <text x={padX} y={H - 8} style={{ ...lbl, fill: '#c8323a' }}>footpaths below library minimum</text>}
          {fpOk && row >= 60 && <text x={padX} y={H - 8} style={{ ...lbl, fill: GOOD }}>footpaths meet library minimum</text>}
        </Figure>
        <ResultCard title="Street section" fileName="fpro-street-section" error={err}
          inputs={[{ label: 'ROW', value: `${s.row} ft` }, ...s.els.map((e, i) => ({ label: `${i + 1}. ${KINDS.find((o) => o.v === e.kind)!.label}`, value: `${e.w} ft` }))]}
          results={[
            { label: 'Elements total vs ROW', value: `${fmt(total, 1)} / ${fmt(row, 1)}`, unit: 'ft', primary: true, tone: Math.abs(total - row) < 0.01 ? 'good' : 'bad', note: total > row ? `${fmt(total - row, 1)} ft over the ROW` : total < row ? `${fmt(row - total, 1)} ft unallocated` : 'Fits exactly' },
            { label: 'Carriageway (traffic lanes)', value: by('lane'), unit: `ft · ${lanes} lanes`, primary: true },
            { label: 'Pedestrian space (footpaths)', value: by('footpath'), unit: `ft · ${fmt((by('footpath') / Math.max(row, 1)) * 100, 0)}% of ROW` },
            { label: 'Green (verges, median)', value: by('verge') + by('median'), unit: 'ft' },
            { label: 'Parking and service', value: by('parking') + by('service'), unit: 'ft' },
            { label: 'Footpaths on both sides, min 4 ft (ROW 60 ft and above)', value: row < 60 ? 'Not required' : fpOk ? 'Meets' : 'Does not meet', tone: fpOk ? 'good' : 'bad' },
            { label: 'Service road both sides (ROW above 80 ft)', value: row <= 80 ? 'Not required' : srOk ? 'Meets' : 'Does not meet', tone: srOk ? 'good' : 'bad' },
          ]}
          method="Sum of element widths against the right of way; library minimums checked"
          formula={['sum of element widths = ROW', 'pedestrian share = footpath width / ROW']}
          sources={[...(fpRule ? [citeRule(fpRule)] : []), ...(srRule ? [citeRule(srRule)] : []), formulaSource('Element widths are your design; lane widths of 10-12 ft are common practice')]}
          assumptions={['Footpath and service road checks use the Punjab Private Housing Schemes Rules 2022 and apply to housing schemes.', 'Element widths other than those checks are design choices, not regulations.']}
        />
      </>}
    />
  );
}
