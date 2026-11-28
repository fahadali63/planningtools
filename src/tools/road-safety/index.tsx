import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { SeriesInput } from '../../components/SeriesInput';
import { Figure, lbl, lblInk, MUSTARD, FAINT, BAD } from '../../components/Drawing';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { fmt, num } from '../../lib/format';

const SAMPLE = 'Kalma Chowk, 2, 9, 30, 85\nFerozepur Rd km 4, 1, 6, 22, 60\nThokar Niaz Baig, 3, 12, 41, 110\nCanal Rd at Mall, 0, 4, 18, 70\nMain Blvd Gulberg, 1, 3, 25, 55';

export default function RoadSafety() {
  const wF = useDefault('epdo_fatal'), wI = useDefault('epdo_injury');
  const [s, set, reset] = usePersisted('road-safety', { data: SAMPLE, wf: String(wF), wi: String(wI), years: '3' });
  const rows = s.data.trim().split(/\r?\n/).map((l) => l.split(',').map((x) => x.trim())).filter((r) => r.length >= 5 && r.slice(1, 5).every((x) => Number.isFinite(Number(x))))
    .map((r) => { const [f, i, p, aadt] = r.slice(1, 5).map(Number); return { name: r[0], f, i, p, aadt }; });
  const wf = num(s.wf), wi = num(s.wi), yrs = num(s.years) || 1;
  const err = rows.length < 1 ? 'Enter at least one site: name, fatal, injury, damage-only crashes, traffic (AADT in thousands).' : null;
  const scored = rows.map((r) => ({ ...r, epdo: wf * r.f + wi * r.i + r.p, rate: ((r.f + r.i + r.p) * 1e6) / (yrs * 365 * r.aadt * 1000) })).sort((a, b) => b.epdo - a.epdo);
  const avgRate = scored.length ? scored.reduce((a, r) => a + r.f + r.i + r.p, 0) * 1e6 / scored.reduce((a, r) => a + yrs * 365 * r.aadt * 1000, 0) : 0;
  const W = 680, rowH = 28, H = 40 + scored.length * rowH, max = Math.max(...scored.map((r) => r.epdo), 1);
  return (
    <ToolPage id="road-safety" onReset={reset}
      intro="Rank crash locations (junctions or road sections) to find the worst hotspots. Each site gets an equivalent property-damage-only (EPDO) score that weights fatal and injury crashes, and a crash rate per million vehicles so busy and quiet sites can be compared fairly. Use Rescue 1122 or police crash records."
      inputs={<>
        <SeriesInput label="Site, fatal, injury, damage-only, AADT (thousand veh/day)" value={s.data} onChange={(v) => set({ ...s, data: v })} rows={10} help={`${rows.length} sites read. Sample values are illustrative.`} />
        <FieldGroup title="Weights">
          <NumberField label="Fatal crash weight" unit="x PDO" value={s.wf} onChange={(v) => set({ ...s, wf: v })} help="Typical value, verify" />
          <NumberField label="Injury crash weight" unit="x PDO" value={s.wi} onChange={(v) => set({ ...s, wi: v })} help="Typical value, verify" />
          <NumberField label="Years of records" unit="years" value={s.years} onChange={(v) => set({ ...s, years: v })} />
        </FieldGroup>
      </>}
      result={<>
        {!err && (
          <Figure title="Hotspot ranking" note="EPDO score" w={W} h={H} label="Bar chart of EPDO scores by site">
            {scored.map((r, i) => (
              <g key={r.name} transform={`translate(0,${24 + i * rowH})`}>
                <text x={190} y={14} textAnchor="end" style={i === 0 ? lblInk : lbl}>{r.name.slice(0, 26)}</text>
                <rect x={200} y={2} width={(r.epdo / max) * 380} height={16} fill={i === 0 ? MUSTARD : FAINT} />
                <rect x={200} y={2} width={((wf * r.f) / max) * 380} height={16} fill={BAD} opacity={0.7} />
                <text x={206 + (r.epdo / max) * 380} y={14} style={lbl}>{fmt(r.epdo, 0)}{r.rate > avgRate * 1.5 ? ' · high rate' : ''}</text>
              </g>
            ))}
            <text x={200} y={14} style={lbl}>red = fatal share of the score</text>
          </Figure>
        )}
        <ResultCard title="Crash hotspots" fileName="fpro-road-safety" error={err}
          inputs={[{ label: 'Sites', value: rows.length }, { label: 'Weights fatal / injury', value: `${s.wf} / ${s.wi}` }, { label: 'Years', value: s.years }]}
          results={err ? [] : [
            { label: 'Worst site (EPDO)', value: scored[0].name, primary: true, tone: 'bad' },
            { label: 'Average crash rate (all sites)', value: avgRate, unit: 'crashes per million vehicles', digits: 2 },
            ...scored.map((r, i) => ({ label: `${i + 1}. ${r.name}`, value: r.epdo, unit: `EPDO · ${fmt(r.rate, 2)} per M veh`, digits: 0, tone: (r.rate > avgRate * 1.5 ? 'bad' : undefined) as 'bad' | undefined })),
          ]}
          method="Equivalent Property Damage Only (EPDO) score and crash rate per million entering vehicles"
          formula={['EPDO = w_f x fatal + w_i x injury + damage-only', 'rate = crashes x 10^6 / (years x 365 x AADT)']}
          sources={[formulaSource('EPDO ranking (AASHTO Highway Safety Manual network screening)'), typicalSource('Crash severity weights (Settings)')]}
          assumptions={['Unreported damage-only crashes are common in Pakistan; EPDO is then driven by fatal and injury records.', 'Use the same years for every site.']}
        />
      </>}
    />
  );
}
