import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { stoppingSightDistance, minRadius, superelevationFor } from '../../calc/traffic';
import { num } from '../../lib/format';

export default function GeometricDesign() {
  const t = useDefault('reaction_time'), f = useDefault('f_long'), fs = useDefault('f_side'), e = useDefault('e_max');
  const [s, set, reset] = usePersisted('geometric-design', { V: '60', t: String(t), f: String(f), G: '0', fs: String(fs), e: String(e), R: '' });
  let error = validateNumber(s.V, { min: 1, max: 200 }) || validateNumber(s.t, { min: 0 }) || validateNumber(s.f, { min: 0.01, max: 1 }) || validateNumber(s.G, { min: -15, max: 15 }) || validateNumber(s.fs, { min: 0, max: 1 }) || validateNumber(s.e, { min: 0, max: 0.2 }) || validateNumber(s.R, { min: 1, allowEmpty: true });
  let ssd: ReturnType<typeof stoppingSightDistance> | null = null, R = 0, eReq: number | null = null;
  if (!error) {
    try {
      const V = num(s.V);
      ssd = stoppingSightDistance(V, num(s.t), num(s.f), num(s.G) / 100);
      R = minRadius(V, num(s.e), num(s.fs));
      if (s.R.trim()) eReq = superelevationFor(V, num(s.R), num(s.fs));
    } catch (x) { error = (x as Error).message; }
  }
  const mToFt = (m: number) => m / 0.3048;
  return (
    <ToolPage id="geometric-design" onReset={reset}
      intro="Stopping sight distance, minimum horizontal curve radius and the superelevation needed for a radius, from the design speed. Standard formulas with editable friction factors."
      inputs={<>
        <NumberField label="Design speed V" unit="km/h" value={s.V} onChange={(v) => set({ ...s, V: v })} />
        <FieldGroup title="Stopping sight distance">
          <NumberField label="Perception-reaction time" unit="s" value={s.t} onChange={(v) => set({ ...s, t: v })} source={typicalSource('Settings')} />
          <NumberField label="Longitudinal friction f" value={s.f} onChange={(v) => set({ ...s, f: v })} source={typicalSource('Settings')} />
          <NumberField label="Grade" unit="% (+up, -down)" min={-15} value={s.G} onChange={(v) => set({ ...s, G: v })} />
        </FieldGroup>
        <FieldGroup title="Horizontal curve">
          <NumberField label="Max superelevation e" unit="m/m" value={s.e} onChange={(v) => set({ ...s, e: v })} source={typicalSource('Settings')} />
          <NumberField label="Side friction f" value={s.fs} onChange={(v) => set({ ...s, fs: v })} source={typicalSource('Settings')} />
          <NumberField label="Curve radius to check (optional)" unit="m" allowEmpty value={s.R} onChange={(v) => set({ ...s, R: v })} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Geometric design" fileName="fpro-geometric-design" error={error}
        inputs={[{ label: 'Design speed', value: `${s.V} km/h` }, { label: 'Reaction time', value: `${s.t} s` }, { label: 'f', value: s.f }, { label: 'Grade', value: `${s.G}%` }, { label: 'e max', value: s.e }, { label: 'Side friction', value: s.fs }, { label: 'Radius checked', value: s.R || '-' }]}
        results={ssd ? [
          { label: 'Stopping sight distance', value: ssd.ssd, unit: 'm', primary: true, digits: 1, note: `${mToFt(ssd.ssd).toFixed(0)} ft` },
          { label: 'Minimum curve radius', value: R, unit: 'm', primary: true, digits: 1, note: `${mToFt(R).toFixed(0)} ft` },
          ...(eReq !== null ? [{ label: 'Superelevation needed at your radius', value: Math.max(0, eReq), unit: 'm/m', primary: true, digits: 3, tone: eReq > num(s.e) ? 'bad' : 'good', note: eReq > num(s.e) ? 'Above maximum: increase radius or reduce speed' : eReq <= 0 ? 'No superelevation needed beyond normal camber' : 'Within maximum' } as const] : []),
          { label: 'Reaction (lag) distance', value: ssd.lag, unit: 'm', digits: 1 },
          { label: 'Braking distance', value: ssd.braking, unit: 'm', digits: 1 },
        ] : []}
        method="Stopping sight distance and minimum radius (standard highway geometry)"
        formula={['SSD = 0.278 V t + V² / (254 (f + G))   (m, V in km/h)', 'R min = V² / (127 (e + f))', 'e needed = V² / (127 R) - f']}
        sources={[formulaSource('Stopping sight distance and curve radius (AASHTO/IRC-style formulas)'), typicalSource('Reaction time, friction and superelevation (Settings)')]}
        assumptions={['Wet pavement friction should be used for design.', 'Grade as a decimal in the formula; downhill grades are negative and increase SSD.', 'Check with the road authority for adopted design values.']}
      />}
    />
  );
}
