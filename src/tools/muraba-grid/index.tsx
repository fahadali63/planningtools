import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, TextField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { Figure, Dim, North, lbl, lblInk, INK, MUTED } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { fmt, num } from '../../lib/format';

/** Parse "1-5, 12, 25" into killa numbers 1..25. */
export function parseKillas(t: string): number[] {
  const out = new Set<number>();
  for (const part of t.split(/[,\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)-(\d+)$/);
    if (m) { for (let i = Math.min(+m[1], +m[2]); i <= Math.max(+m[1], +m[2]); i++) if (i >= 1 && i <= 25) out.add(i); }
    else if (/^\d+$/.test(part) && +part >= 1 && +part <= 25) out.add(+part);
  }
  return [...out].sort((a, b) => a - b);
}

export default function MurabaGrid() {
  const marla = useSettings((s) => s.marlaSqft);
  const [s, set, reset] = usePersisted('muraba-grid', { mw: '1100', md: '990', killas: '1-5, 11, 12', murabas: '1' });
  const err = validateNumber(s.mw, { min: 1 }) || validateNumber(s.md, { min: 1 }) || validateNumber(s.murabas, { min: 0 });
  const mw = num(s.mw), md = num(s.md);
  const kw = mw / 5, kd = md / 5;
  const killaSqft = kw * kd, murabaSqft = mw * md;
  const sel = parseKillas(s.killas);
  const selSqft = sel.length * killaSqft + num(s.murabas || '0') * 0;

  const VW = 560, VH = 520, pad = 60;
  const k = Math.min((VW - 2 * pad) / mw, (VH - 2 * pad) / md);
  const ox = (VW - mw * k) / 2, oy = pad;

  return (
    <ToolPage id="muraba-grid" onReset={reset}
      intro="Rectangulation (murabba-killa) land in Punjab canal colonies is laid out as squares (murabba) of 25 killas. Pick killa numbers to get their area in acres, kanal and marla, and see where they sit in the murabba. The default murabba size follows the grid used in your Spatio muraba tool (1,100 x 990 ft)."
      inputs={<>
        <FieldGroup title="Murabba size (typical, verify in the revenue record)">
          <NumberField label="Murabba width" unit="ft" value={s.mw} onChange={(v) => set({ ...s, mw: v })} />
          <NumberField label="Murabba depth" unit="ft" value={s.md} onChange={(v) => set({ ...s, md: v })} />
        </FieldGroup>
        <TextField label="Killa numbers (e.g. 1-5, 11, 12)" value={s.killas} onChange={(v) => set({ ...s, killas: v })} />
        <NumberField label="Whole murabbas" unit="no." value={s.murabas} onChange={(v) => set({ ...s, murabas: v })} />
      </>}
      result={<>
        <Figure title="Murabba and killas" note={`killa ${fmt(kw, 0)} x ${fmt(kd, 0)} ft`} w={VW} h={VH} label={`Murabba grid with ${sel.length} killas selected`}>
          {Array.from({ length: 25 }, (_, i) => {
            const n = i + 1, row = Math.floor(i / 5), colRaw = i % 5;
            const col = row % 2 === 0 ? colRaw : 4 - colRaw; // serpentine numbering
            const on = sel.includes(n);
            return (
              <g key={n}>
                <rect x={ox + col * kw * k} y={oy + row * kd * k} width={kw * k} height={kd * k} fill={on ? 'url(#fp-hatch)' : '#fff'} stroke={INK} strokeWidth={0.75} />
                {on && <rect x={ox + col * kw * k} y={oy + row * kd * k} width={kw * k} height={kd * k} fill="rgba(110,110,118,0.18)" />}
                <text x={ox + (col + 0.5) * kw * k} y={oy + (row + 0.5) * kd * k + 4} textAnchor="middle" style={on ? lblInk : lbl}>{n}</text>
              </g>
            );
          })}
          <rect x={ox} y={oy} width={mw * k} height={md * k} fill="none" stroke={INK} strokeWidth={1.75} />
          <Dim x1={ox} y1={oy - 18} x2={ox + mw * k} y2={oy - 18} text={`${fmt(mw, 0)} ft`} />
          <Dim x1={ox - 18} y1={oy} x2={ox - 18} y2={oy + md * k} text={`${fmt(md, 0)} ft`} />
          <North x={VW - 28} y={oy + 20} />
          <text x={ox} y={oy + md * k + 26} style={{ ...lbl, fill: MUTED }}>serpentine numbering shown; check the numbering of your mauza in the aks shajra</text>
        </Figure>
        <ResultCard title="Murabba and killa area" fileName="fpro-muraba" error={err}
          inputs={[{ label: 'Murabba', value: `${s.mw} x ${s.md} ft` }, { label: 'Killas', value: sel.join(', ') || '-' }, { label: 'Whole murabbas', value: s.murabas }]}
          results={[
            { label: 'Selected killas', value: sel.length, digits: 0, primary: true },
            { label: 'Area of selected killas', value: selSqft / 43560, unit: 'acres', digits: 3, primary: true },
            { label: 'Area of selected killas', value: selSqft / (marla * 20), unit: 'kanal', digits: 2 },
            { label: 'Area of selected killas', value: selSqft, dim: 'area', digits: 0 },
            { label: 'Whole murabbas', value: (num(s.murabas || '0') * murabaSqft) / 43560, unit: 'acres', digits: 2 },
            { label: 'One killa', value: killaSqft / 43560, unit: 'acres', digits: 3, note: `${fmt(killaSqft / marla, 1)} marla` },
            { label: 'One murabba', value: murabaSqft / 43560, unit: 'acres', digits: 2 },
          ]}
          method="Murabba of 5 x 5 killas; area = killas x killa size"
          formula={['killa = (murabba width / 5) x (murabba depth / 5)', '1 acre = 43,560 sq ft; 1 kanal = 20 marla']}
          sources={[typicalSource('Murabba 1,100 x 990 ft (25 acres, killa 220 x 198 ft) as in the project muraba grid tool'), formulaSource('Area arithmetic')]}
          assumptions={['Murabba sizes vary between colonies and settlements; take the size and killa numbering from the revenue record (aks shajra) of your mauza.']}
        />
      </>}
    />
  );
}
