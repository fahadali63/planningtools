import { Plus, Trash2 } from 'lucide-react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { CellInput, NumberField, Segmented, validateNumber } from '../../components/InputField';
import { ResultCard, ResultSummary, type ResultItem } from '../../components/ResultCard';
import { PlotShape } from '../../components/PlotShape';
import { usePhone } from '../../lib/usePhone';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { rectangleArea, quadAreaFromSidesAndDiagonal, shoelaceArea, polygonPerimeter, quadCorners, type Point } from '../../calc/plot';
import { AREA_UNITS, fromSqft } from '../../calc/units';
import { fmt, num } from '../../lib/format';

type Mode = 'rect' | 'quad' | 'coords';
const INIT = { mode: 'rect' as Mode, unit: 'ft' as 'ft' | 'm', length: '60', width: '30', ab: '30', bc: '60', cd: '32', da: '58', ac: '67', pts: [['0', '0'], ['30', '0'], ['32', '60'], ['0', '58']] as string[][] };

export default function PlotArea() {
  const marla = useSettings((s) => s.marlaSqft);
  const [s, set, reset] = usePersisted('plot-area', INIT);
  const phone = usePhone();
  const k = s.unit === 'm' ? 1 / 0.3048 : 1; // input length -> ft

  let areaFt2: number | null = null;
  let perimeter: number | null = null;
  let error: string | null = null;
  let method = '';
  let formula: string[] = [];
  try {
    if (s.mode === 'rect') {
      error = validateNumber(s.length, {}) || validateNumber(s.width, {});
      if (!error) { areaFt2 = rectangleArea(num(s.length) * k, num(s.width) * k); perimeter = 2 * (num(s.length) + num(s.width)) * k; }
      method = 'Rectangle: area = length x width';
      formula = ['A = L x W', 'P = 2 (L + W)'];
    } else if (s.mode === 'quad') {
      const v = [s.ab, s.bc, s.cd, s.da, s.ac];
      error = v.map((x) => validateNumber(x, {})).find(Boolean) ?? null;
      if (!error) { areaFt2 = quadAreaFromSidesAndDiagonal(...(v.map((x) => num(x) * k) as [number, number, number, number, number])); perimeter = (num(s.ab) + num(s.bc) + num(s.cd) + num(s.da)) * k; }
      method = "Four sides + one diagonal, two triangles by Heron's formula";
      formula = ['Triangle area = sqrt(s(s-a)(s-b)(s-c)), s = (a+b+c)/2', 'A = area(AB, BC, AC) + area(CD, DA, AC)'];
    } else {
      const pts: Point[] = s.pts.map(([x, y]) => ({ x: num(x) * k, y: num(y) * k }));
      if (pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) error = 'Every corner needs an X and Y value.';
      else { areaFt2 = shoelaceArea(pts); perimeter = polygonPerimeter(pts); }
      method = "Coordinates: shoelace (surveyor's) formula";
      formula = ['A = | sum (x_i y_(i+1) - x_(i+1) y_i) | / 2', 'P = sum of distances between consecutive corners'];
    }
  } catch (e) { error = (e as Error).message; }

  const results: ResultItem[] = areaFt2 === null ? [] : [
    { label: 'Area', value: areaFt2, dim: 'area', primary: true },
    { label: 'Area in marla', value: fromSqft(areaFt2, 'marla', marla), unit: 'marla', primary: true, digits: 3 },
    { label: 'Area in kanal', value: fromSqft(areaFt2, 'kanal', marla), unit: 'kanal', primary: true, digits: 4 },
    { label: 'Perimeter', value: perimeter, dim: 'length' },
    ...AREA_UNITS.filter((u) => !['marla', 'kanal', 'sqft'].includes(u.id)).map((u) => ({ label: u.label, value: fromSqft(areaFt2!, u.id, marla), unit: u.short, digits: 4 })),
  ];

  const setPt = (i: number, j: number, v: string) => set({ ...s, pts: s.pts.map((p, pi) => (pi === i ? p.map((c, ci) => (ci === j ? v : c)) : p)) });
  const L = s.unit;
  // Corners for the drawing, in the unit the user typed.
  let shape: Point[] = [];
  if (!error && areaFt2 !== null) {
    if (s.mode === 'rect') { const l = num(s.length), w = num(s.width); shape = [{ x: 0, y: 0 }, { x: l, y: 0 }, { x: l, y: w }, { x: 0, y: w }]; }
    else if (s.mode === 'quad') shape = quadCorners(num(s.ab), num(s.bc), num(s.cd), num(s.da), num(s.ac));
    else shape = s.pts.map(([x, y]) => ({ x: num(x), y: num(y) }));
  }
  const marlaText = areaFt2 === null ? undefined : `${fmt(fromSqft(areaFt2, 'marla', marla), 2)} marla`;
  const short = s.mode === 'rect' ? 'A = L x W' : s.mode === 'quad' ? "Heron's formula, two triangles" : 'shoelace formula';
  const unitToggle = <Segmented label="Input length unit" value={s.unit} onChange={(u) => set({ ...s, unit: u })} options={[{ value: 'ft', label: 'Feet' }, { value: 'm', label: 'Metres' }]} className="w-44" />;
  return (
    <ToolPage
      id="plot-area" onReset={reset}
      intro="Find the area of a rectangular or irregular plot from side lengths or corner coordinates, in every unit."
      inputs={<>
        <Segmented label="Plot shape" value={s.mode} onChange={(m) => set({ ...s, mode: m })} options={[
          { value: 'rect', label: 'Rectangle' }, { value: 'quad', label: '4 sides + 1' }, { value: 'coords', label: 'Corners' },
        ]} />
        {s.mode === 'rect' && <div className="grid grid-cols-2 gap-3"><NumberField label="Length" unit={L} value={s.length} onChange={(v) => set({ ...s, length: v })} /><NumberField label="Width" unit={L} value={s.width} onChange={(v) => set({ ...s, width: v })} /></div>}
        {s.mode === 'quad' && <FieldGroup title="Sides in order A-B-C-D">
          <NumberField label="Side AB" unit={L} value={s.ab} onChange={(v) => set({ ...s, ab: v })} />
          <NumberField label="Side BC" unit={L} value={s.bc} onChange={(v) => set({ ...s, bc: v })} />
          <NumberField label="Side CD" unit={L} value={s.cd} onChange={(v) => set({ ...s, cd: v })} />
          <NumberField label="Side DA" unit={L} value={s.da} onChange={(v) => set({ ...s, da: v })} />
          <NumberField label="Diagonal AC" unit={L} value={s.ac} onChange={(v) => set({ ...s, ac: v })} help="Measured corner A to corner C" />
        </FieldGroup>}
        {s.mode === 'coords' && (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-xs text-slate-500">Corners in order ({L})</legend>
            {s.pts.map((p, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-6 text-xs font-medium text-slate-500">{i + 1}</span>
                <CellInput ariaLabel={`X ${i + 1}`} value={p[0]} min={-1e12} onChange={(v) => setPt(i, 0, v)} />
                <CellInput ariaLabel={`Y ${i + 1}`} value={p[1]} min={-1e12} onChange={(v) => setPt(i, 1, v)} />
                <button type="button" aria-label="Remove corner" disabled={s.pts.length <= 3} onClick={() => set({ ...s, pts: s.pts.filter((_, pi) => pi !== i) })} className="rounded p-1 text-slate-400 hover:text-[#b3261e] disabled:opacity-30"><Trash2 size={15} /></button>
              </div>
            ))}
            <button type="button" onClick={() => set({ ...s, pts: [...s.pts, ['', '']] })} className="inline-flex items-center gap-1 text-xs font-medium text-navy-950"><Plus size={14} /> Add corner</button>
          </fieldset>
        )}
        <div className="flex items-center justify-between gap-3"><span className="text-[13px] text-navy-900">Unit</span>{unitToggle}</div>
      </>}
      summary={phone ? <ResultSummary results={results} unit={s.unit} error={error} /> : undefined}
      result={<ResultCard title="Plot area" fileName="fpro-plot-area" error={error}
        phone={phone ? { unit: s.unit, onReset: reset, note: `Standard formula: ${short} · Marla = ${marla} sq ft` } : undefined}
        inputs={s.mode === 'rect' ? [{ label: 'Length', value: `${s.length} ${L}` }, { label: 'Width', value: `${s.width} ${L}` }] : s.mode === 'quad' ? [{ label: 'AB, BC, CD, DA', value: `${s.ab}, ${s.bc}, ${s.cd}, ${s.da} ${L}` }, { label: 'Diagonal AC', value: `${s.ac} ${L}` }] : s.pts.map((p, i) => ({ label: `Corner ${i + 1}`, value: `(${p[0]}, ${p[1]}) ${L}` }))}
        results={results} method={method} formula={formula}
        sources={[formulaSource(method)]}
        assumptions={['Plot is flat (horizontal area).', 'Corners entered in order around the boundary (clockwise or anticlockwise).', `Marla = ${marla} sq ft (your setting).`]}
      ><PlotShape points={shape} unit={L} center={marlaText} className="mx-auto h-auto w-full max-w-[380px]" /></ResultCard>}
    />
  );
}
