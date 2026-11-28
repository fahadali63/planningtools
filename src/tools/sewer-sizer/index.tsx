import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, SelectField, validateNumber } from '../../components/InputField';
import { ResultCard, type ResultItem } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useDefault } from '../../store/settings';
import { circularPipe, rectangularChannel, sizePipe } from '../../calc/hydraulics';
import { num } from '../../lib/format';

const STD_DIAMETERS_MM = [150, 200, 225, 300, 375, 450, 525, 600, 675, 750, 900, 1050, 1200, 1350, 1500, 1800];

export default function SewerSizer() {
  const nC = useDefault('n_concrete'), nP = useDefault('n_pvc'), nB = useDefault('n_brick'), nE = useDefault('n_earth');
  const vmin = useDefault('v_min'), vmax = useDefault('v_max');
  const [s, set, reset] = usePersisted('sewer-sizer', { shape: 'circle', mode: 'check', D: '450', depth: '80', b: '1.0', y: '0.5', S: '0.002', n: String(nC), Q: '150', vmin: String(vmin), vmax: String(vmax) });
  const isCircle = s.shape === 'circle';
  const errs = [validateNumber(s.S, { min: 0.000001 }), validateNumber(s.n, { min: 0.001 }), validateNumber(s.vmin, { min: 0 }), validateNumber(s.vmax, { min: 0 }),
    ...(isCircle ? (s.mode === 'size' ? [validateNumber(s.Q, { min: 0 })] : [validateNumber(s.D, { min: 1 }), validateNumber(s.depth, { min: 1, max: 100 })]) : [validateNumber(s.b, { min: 0.01 }), validateNumber(s.y, { min: 0.01 })])];
  let error = errs.find(Boolean) ?? null;
  let results: ResultItem[] = [];
  let note = '';
  if (!error) {
    try {
      const n = num(s.n), S = num(s.S);
      let r; let label = '';
      if (isCircle && s.mode === 'size') {
        const sized = sizePipe(num(s.Q) / 1000, n, S, STD_DIAMETERS_MM.map((d) => d / 1000));
        if (!sized) throw new Error('No listed diameter up to 1800 mm carries this flow at this slope. Increase slope or use parallel pipes.');
        r = sized.full; label = `Smallest listed pipe: ${Math.round(sized.D * 1000)} mm`;
        note = `Full-flow capacity ${(r.Q * 1000).toFixed(1)} L/s vs design ${s.Q} L/s.`;
        results.push({ label: 'Pipe diameter', value: Math.round(sized.D * 1000), unit: 'mm', primary: true, digits: 0 });
      } else if (isCircle) {
        r = circularPipe(num(s.D) / 1000, n, S, num(s.depth) / 100); label = `${s.D} mm pipe at ${s.depth}% depth`;
      } else {
        r = rectangularChannel(num(s.b), num(s.y), n, S); label = `${s.b} m x ${s.y} m channel`;
      }
      const vOk = r.V >= num(s.vmin) && r.V <= num(s.vmax);
      results = [
        ...results,
        { label: 'Flow capacity Q', value: r.Q * 1000, unit: 'L/s', primary: true, digits: 1 },
        { label: 'Velocity V', value: r.V, unit: 'm/s', primary: true, digits: 2, tone: vOk ? 'good' : 'bad', note: vOk ? 'Within limits' : r.V < num(s.vmin) ? 'Below self-cleansing velocity' : 'Above maximum velocity' },
        { label: 'Flow capacity Q', value: r.Q, unit: 'm³/s', digits: 4 },
        { label: 'Flow capacity Q', value: r.Q / 0.028316846592, unit: 'cusec', digits: 2 },
        { label: 'Flow area', value: r.area, unit: 'm²', digits: 4 },
        { label: 'Wetted perimeter', value: r.wettedPerimeter, unit: 'm', digits: 3 },
        { label: 'Hydraulic radius R', value: r.R, unit: 'm', digits: 4 },
        { label: 'Section', value: label },
      ];
    } catch (e) { error = (e as Error).message; }
  }
  return (
    <ToolPage id="sewer-sizer" onReset={reset}
      intro="Capacity and velocity of a circular pipe (full or part full) or a rectangular drain using Manning's equation, with checks against minimum and maximum velocity. Can also pick the smallest standard pipe for a flow."
      inputs={<>
        <FieldGroup title="Section">
          <SelectField label="Shape" value={s.shape} onChange={(v) => set({ ...s, shape: v })} options={[{ value: 'circle', label: 'Circular pipe' }, { value: 'rect', label: 'Rectangular channel / drain' }]} />
          {isCircle && <SelectField label="Task" value={s.mode} onChange={(v) => set({ ...s, mode: v })} options={[{ value: 'check', label: 'Check a pipe' }, { value: 'size', label: 'Size a pipe for a flow' }]} />}
          {isCircle && s.mode === 'check' && <><NumberField label="Diameter" unit="mm" value={s.D} onChange={(v) => set({ ...s, D: v })} /><NumberField label="Flow depth (% of D)" unit="%" value={s.depth} onChange={(v) => set({ ...s, depth: v })} /></>}
          {isCircle && s.mode === 'size' && <NumberField label="Design flow" unit="L/s" value={s.Q} onChange={(v) => set({ ...s, Q: v })} />}
          {!isCircle && <><NumberField label="Bed width b" unit="m" value={s.b} onChange={(v) => set({ ...s, b: v })} /><NumberField label="Flow depth y" unit="m" value={s.y} onChange={(v) => set({ ...s, y: v })} /></>}
        </FieldGroup>
        <FieldGroup title="Hydraulics">
          <NumberField label="Slope S" unit="m/m" value={s.S} onChange={(v) => set({ ...s, S: v })} help="e.g. 0.002 = 1 in 500" />
          <SelectField label="Manning's n preset" value={s.n} onChange={(v) => set({ ...s, n: v })} options={[{ value: String(nC), label: `Concrete ${nC}` }, { value: String(nP), label: `PVC/HDPE ${nP}` }, { value: String(nB), label: `Brick ${nB}` }, { value: String(nE), label: `Earthen ${nE}` }, ...(![nC, nP, nB, nE].map(String).includes(s.n) ? [{ value: s.n, label: `Custom ${s.n}` }] : [])]} />
          <NumberField label="Manning's n" value={s.n} onChange={(v) => set({ ...s, n: v })} source={typicalSource('Settings')} />
          <NumberField label="Min velocity" unit="m/s" value={s.vmin} onChange={(v) => set({ ...s, vmin: v })} source={typicalSource('Settings')} />
          <NumberField label="Max velocity" unit="m/s" value={s.vmax} onChange={(v) => set({ ...s, vmax: v })} source={typicalSource('Settings')} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Pipe / channel capacity" fileName="fpro-sewer-sizer" error={error}
        inputs={Object.entries(s).map(([k, v]) => ({ label: k, value: v }))}
        results={results}
        method="Manning's equation"
        formula={['V = (1/n) R^(2/3) S^(1/2)', 'Q = V x A, R = A / P', 'Part-full circle: θ = 2 acos(1 - 2y/D), A = D²(θ - sin θ)/8, P = Dθ/2', 'Rectangle: A = b y, P = b + 2y']}
        sources={[formulaSource("Manning's equation (open channel / gravity pipe flow)"), typicalSource("Manning's n and velocity limits (Settings)")]}
        assumptions={['Uniform, steady gravity flow.', 'Standard diameter list is a common series; check what local suppliers stock.', ...(note ? [note] : [])]}
      />}
    />
  );
}
