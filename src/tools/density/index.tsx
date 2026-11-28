import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { densityYield } from '../../calc/planning';
import { num } from '../../lib/format';

export default function Density() {
  const eff = useDefault('apt_efficiency');
  const [s, set, reset] = usePersisted('density', { pop: '12000', du: '2000', gross: '100', net: '55', plot: '18000', far: '6', unit: '1200', eff: String(eff) });
  const error = ['pop', 'du', 'net', 'plot', 'far', 'unit'].map((k) => validateNumber((s as Record<string, string>)[k], { min: 0 })).find(Boolean) || validateNumber(s.gross, { min: 0.01 }) || validateNumber(s.eff, { min: 0, max: 100 }) || null;
  const r = error ? null : densityYield({ population: num(s.pop), dwellings: num(s.du), grossAcres: num(s.gross), netResidentialAcres: num(s.net), plotSqft: num(s.plot), far: num(s.far), unitSqft: num(s.unit), efficiencyPct: num(s.eff) });
  return (
    <ToolPage id="density" onReset={reset}
      intro="Gross and net density for an area, and how many apartments fit on a plot from its FAR. Use the Building Envelope Checker to find the FAR allowed."
      inputs={<>
        <FieldGroup title="Area density">
          <NumberField label="Population" unit="people" value={s.pop} onChange={(v) => set({ ...s, pop: v })} />
          <NumberField label="Dwelling units" unit="DU" value={s.du} onChange={(v) => set({ ...s, du: v })} />
          <NumberField label="Gross area" unit="acres" value={s.gross} onChange={(v) => set({ ...s, gross: v })} />
          <NumberField label="Net residential area" unit="acres" value={s.net} onChange={(v) => set({ ...s, net: v })} />
        </FieldGroup>
        <FieldGroup title="Apartment yield">
          <NumberField label="Plot area" unit="sq ft" value={s.plot} onChange={(v) => set({ ...s, plot: v })} />
          <NumberField label="FAR (1 : x)" unit="x" value={s.far} onChange={(v) => set({ ...s, far: v })} />
          <NumberField label="Average apartment size" unit="sq ft" value={s.unit} onChange={(v) => set({ ...s, unit: v })} />
          <NumberField label="Saleable efficiency" unit="%" value={s.eff} onChange={(v) => set({ ...s, eff: v })} source={typicalSource('default from Settings')} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Density and yield" fileName="fpro-density" error={error}
        inputs={Object.entries(s).map(([k, v]) => ({ label: k, value: v }))}
        results={r ? [
          { label: 'Gross density', value: r.grossPersonsPerHa, unit: 'persons/ha', primary: true, digits: 0 },
          { label: 'Net dwelling density', value: r.netDuPerAcre, unit: 'DU/acre', primary: true, digits: 1 },
          { label: 'Apartments on the plot', value: r.apartments, unit: 'units', primary: true, digits: 0 },
          { label: 'Gross density', value: r.grossPersonsPerAcre, unit: 'persons/acre', digits: 1 },
          { label: 'Net density', value: r.netPersonsPerAcre, unit: 'persons/acre', digits: 1 },
          { label: 'Net density', value: r.netPersonsPerHa, unit: 'persons/ha', digits: 0 },
          { label: 'Gross dwelling density', value: r.grossDuPerAcre, unit: 'DU/acre', digits: 1 },
          { label: 'Gross dwelling density', value: r.grossDuPerHa, unit: 'DU/ha', digits: 1 },
          { label: 'Total floor area (plot x FAR)', value: r.totalFloorSqft, dim: 'area' },
          { label: 'Saleable floor area', value: r.saleableSqft, dim: 'area' },
        ] : []}
        method="Density ratios and FAR-based yield"
        formula={['gross density = population / gross area', 'net density = population / net residential area', 'DU density = dwellings / area', 'apartments = floor(plot area x FAR x efficiency / unit size)', '1 acre = 0.404686 ha']}
        sources={[formulaSource('Density ratios; FAR yield'), typicalSource('Saleable efficiency (Settings)')]}
        assumptions={['FAR is entered by you; check the allowed FAR with the Building Envelope Checker.', 'Efficiency accounts for stairs, lifts, corridors and walls.', 'Parking and community use floors are not deducted unless reflected in efficiency.']}
      />}
    />
  );
}
