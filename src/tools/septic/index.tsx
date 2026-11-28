import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { septicTank, soakPit } from '../../calc/hydraulics';
import { num } from '../../lib/format';

export default function Septic() {
  const d = {
    lpcd: useDefault('septic_lpcd'), det: useDefault('septic_detention'), sludge: useDefault('septic_sludge'), years: useDefault('septic_desludge'),
    depth: useDefault('septic_depth'), fb: useDefault('septic_freeboard'), lw: useDefault('septic_lw'), rate: useDefault('soak_rate'), dia: useDefault('soak_dia'),
  };
  const [s, set, reset] = usePersisted('septic', { users: '10', lpcd: String(d.lpcd), det: String(d.det), sludge: String(d.sludge), years: String(d.years), depth: String(d.depth), fb: String(d.fb), lw: String(d.lw), rate: String(d.rate), dia: String(d.dia) });
  const keys = Object.keys(s) as (keyof typeof s)[];
  let error = keys.map((k) => validateNumber(s[k], { min: k === 'fb' ? 0 : 0.01 })).find(Boolean) ?? null;
  let t: ReturnType<typeof septicTank> | null = null, p: ReturnType<typeof soakPit> | null = null;
  if (!error) {
    try {
      t = septicTank({ users: num(s.users), wastewaterLpcd: num(s.lpcd), detentionDays: num(s.det), sludgeLpcy: num(s.sludge), desludgeYears: num(s.years), freeboardM: num(s.fb), depthM: num(s.depth), lengthToWidth: num(s.lw) });
      p = soakPit(t.dailyFlowL, num(s.rate), num(s.dia));
    } catch (e) { error = (e as Error).message; }
  }
  return (
    <ToolPage id="septic" onReset={reset}
      intro="Size a septic tank and a soak pit for a number of users. All design factors are editable guidance values; confirm with a percolation test and the local authority."
      inputs={<>
        <NumberField label="Number of users" unit="persons" value={s.users} onChange={(v) => set({ ...s, users: v })} />
        <FieldGroup title="Tank factors (typical, verify)">
          <NumberField label="Wastewater" unit="L/person/day" value={s.lpcd} onChange={(v) => set({ ...s, lpcd: v })} />
          <NumberField label="Detention time" unit="days" value={s.det} onChange={(v) => set({ ...s, det: v })} />
          <NumberField label="Sludge rate" unit="L/person/year" value={s.sludge} onChange={(v) => set({ ...s, sludge: v })} />
          <NumberField label="Desludging interval" unit="years" value={s.years} onChange={(v) => set({ ...s, years: v })} />
          <NumberField label="Liquid depth" unit="m" value={s.depth} onChange={(v) => set({ ...s, depth: v })} />
          <NumberField label="Freeboard" unit="m" value={s.fb} onChange={(v) => set({ ...s, fb: v })} />
          <NumberField label="Length : width" unit="ratio" value={s.lw} onChange={(v) => set({ ...s, lw: v })} />
        </FieldGroup>
        <FieldGroup title="Soak pit (typical, verify)">
          <NumberField label="Infiltration rate" unit="L/m²/day" value={s.rate} onChange={(v) => set({ ...s, rate: v })} help="Best from a percolation test" />
          <NumberField label="Pit diameter" unit="m" value={s.dia} onChange={(v) => set({ ...s, dia: v })} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Septic tank and soak pit" fileName="fpro-septic" error={error}
        inputs={keys.map((k) => ({ label: k, value: s[k] }))}
        results={t && p ? [
          { label: 'Tank liquid volume', value: t.volumeM3, unit: 'm³', primary: true, digits: 2 },
          { label: 'Tank size (L x W x total depth)', value: `${t.length.toFixed(2)} x ${t.width.toFixed(2)} x ${t.totalDepth.toFixed(2)}`, unit: 'm', primary: true },
          { label: 'Soak pit depth (effective)', value: p.depthM, unit: 'm', primary: true, digits: 2 },
          { label: 'Daily flow', value: t.dailyFlowL, unit: 'L/day', digits: 0 },
          { label: 'Liquid (detention) volume', value: t.liquidL, unit: 'L', digits: 0 },
          { label: 'Sludge storage volume', value: t.sludgeL, unit: 'L', digits: 0 },
          { label: 'Soak pit wall area needed', value: p.areaM2, unit: 'm²', digits: 1 },
          { label: 'Tank liquid volume', value: t.volumeM3 * 35.3147, unit: 'cft', digits: 0 },
        ] : []}
        method="Detention + sludge storage volume; soak pit by infiltration area"
        formula={['V = users x flow x detention + users x sludge rate x desludging years', 'plan area = V / liquid depth; W = sqrt(area / ratio); L = ratio x W', 'soak pit wall area = daily flow / infiltration rate; depth = area / (π D)']}
        sources={[formulaSource('Septic tank volume (detention + sludge); soak pit infiltration area'), typicalSource('All septic and soak pit factors (Settings)')]}
        assumptions={['Soak pit depth is below the inlet pipe; keep the pit bottom well above the water table.', 'Not suitable where the ground is clay or rock; use a percolation test.', 'PHS Rules 2022 rule 10(1)(b)(vii) require a septic tank in each plot for schemes under 40 kanal without public sewerage.']}
      />}
    />
  );
}
