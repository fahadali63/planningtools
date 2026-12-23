import { Plus, Trash2 } from 'lucide-react';
import { Doughnut } from 'react-chartjs-2';
import { ToolPage } from '../../components/ToolPage';
import { CellInput, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, missingSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { fmt, num } from '../../lib/format';
import { PALETTE } from '../../lib/charts';

export default function TripGeneration() {
  const [s, set, reset] = usePersisted('trip-generation', {
    uses: [['Housing', '500', 'dwelling units', '', ''], ['Retail', '20', '1,000 sq ft', '', '']] as string[][],
    modes: [['Car', '30'], ['Motorcycle', '35'], ['Rickshaw / taxi', '10'], ['Public transport', '15'], ['Walk / cycle', '10']] as string[][],
  });
  const rateMissing = s.uses.some((u) => u[3].trim() === '' || u[4].trim() === '');
  const rowErr = s.uses.some((u) => validateNumber(u[1], { min: 0 }) || validateNumber(u[3], { min: 0, allowEmpty: true }) || validateNumber(u[4], { min: 0, max: 100, allowEmpty: true }));
  const modeSum = s.modes.reduce((a, m) => a + num(m[1] || '0'), 0);
  const error = rowErr ? 'Sizes and rates must be zero or more; peak share between 0 and 100%.' : Math.abs(modeSum - 100) > 0.01 ? `Mode shares add up to ${fmt(modeSum, 1)}%; they must total 100%.` : null;
  const rows = s.uses.map((u) => ({ name: u[0], size: num(u[1]), unit: u[2], daily: num(u[1]) * num(u[3]), peak: num(u[1]) * num(u[3]) * num(u[4]) / 100 }));
  const daily = rows.reduce((a, r) => a + (Number.isFinite(r.daily) ? r.daily : 0), 0);
  const peak = rows.reduce((a, r) => a + (Number.isFinite(r.peak) ? r.peak : 0), 0);
  const setU = (i: number, j: number, v: string) => set({ ...s, uses: s.uses.map((u, ui) => (ui === i ? u.map((c, ci) => (ci === j ? v : c)) : u)) });
  const setM = (i: number, j: number, v: string) => set({ ...s, modes: s.modes.map((m, mi) => (mi === i ? m.map((c, ci) => (ci === j ? v : c)) : m)) });
  const cell = 'w-full min-w-0 rounded-md border border-navy-950/[0.14] px-2 py-1 text-sm';
  return (
    <ToolPage id="trip-generation" onReset={reset} wide
      intro="Daily and peak-hour trips from a development: size x trip rate. Trip rates are not in your library, so enter local survey rates. Then split trips by mode."
      inputs={<div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0 overflow-x-auto">
          <div className="mb-1 grid min-w-[480px] grid-cols-[1fr_70px_110px_90px_70px_24px] gap-1.5 text-xs text-slate-500"><span>Land use</span><span>Size</span><span>Size unit</span><span>Trips / unit / day</span><span>Peak %</span><span /></div>
          <div className="space-y-1.5">{s.uses.map((u, i) => (
            <div key={i} className="grid min-w-[480px] grid-cols-[1fr_70px_110px_90px_70px_24px] items-center gap-1.5">
              <input aria-label="Land use" value={u[0]} onChange={(e) => setU(i, 0, e.target.value)} className={cell} />
              <CellInput ariaLabel="Size" value={u[1]} onChange={(v) => setU(i, 1, v)} />
              <input aria-label="Size unit" value={u[2]} onChange={(e) => setU(i, 2, e.target.value)} className={cell} />
              <input aria-label="Trip rate" inputMode="decimal" placeholder="Not in library" value={u[3]} onChange={(e) => setU(i, 3, e.target.value)} className={`${cell} ${u[3] === '' ? 'border-rose-300 bg-bad/[0.05]/40' : ''}`} />
              <input aria-label="Peak share" inputMode="decimal" placeholder="enter %" value={u[4]} onChange={(e) => setU(i, 4, e.target.value)} className={`${cell} ${u[4] === '' ? 'border-rose-300 bg-bad/[0.05]/40' : ''}`} />
              <button type="button" aria-label="Remove" onClick={() => set({ ...s, uses: s.uses.filter((_, ui) => ui !== i) })} className="text-slate-400 hover:text-bad"><Trash2 size={14} /></button>
            </div>))}</div>
          <button type="button" onClick={() => set({ ...s, uses: [...s.uses, ['', '', '', '', '']] })} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-navy-950"><Plus size={14} /> Add land use</button>
        </div>
        <div>
          <p className="mb-1 text-xs text-slate-500">Mode split (% of trips) — your survey values</p>
          <div className="space-y-1.5">{s.modes.map((m, i) => (
            <div key={i} className="grid grid-cols-[1fr_80px] gap-1.5"><input aria-label="Mode" value={m[0]} onChange={(e) => setM(i, 0, e.target.value)} className={cell} /><CellInput ariaLabel="Share" value={m[1]} onChange={(v) => setM(i, 1, v)} /></div>))}</div>
          <p className="mt-1 text-xs text-slate-500">Total: {fmt(modeSum, 1)}%</p>
        </div>
      </div>}
      result={<ResultCard title="Trips generated" fileName="fpro-trip-generation" error={error}
        empty={!error && rateMissing ? 'Trip rates and peak-hour shares are not in the library. Enter a rate and peak % for every land use (from a local survey or an approved TIA).' : null}
        inputs={s.uses.map((u) => ({ label: u[0], value: `${u[1]} ${u[2]} x ${u[3]} trips/day, peak ${u[4]}%` }))}
        results={[
          { label: 'Daily trips', value: daily, unit: 'trips/day', primary: true, digits: 0 },
          { label: 'Peak-hour trips', value: peak, unit: 'trips/h', primary: true, digits: 0 },
          ...s.modes.map((m) => ({ label: `Peak-hour ${m[0]}`, value: (peak * num(m[1])) / 100, unit: 'trips/h', digits: 0 })),
        ]}
        method="Trip rate method"
        formula={['daily trips = Σ size x trip rate', 'peak trips = daily trips x peak-hour share', 'trips by mode = trips x mode share']}
        sources={[formulaSource('Trip rate method (trip generation)'), missingSource('trip rates, peak shares and mode split (user entered)')]}
        assumptions={['Rates are person or vehicle trips as you entered them; keep units consistent.', 'No reduction for internal or pass-by trips.']}
        extraSheets={[{ name: 'Trips', rows: [['Land use', 'Size', 'Unit', 'Daily trips', 'Peak trips'], ...rows.map((r) => [r.name, r.size, r.unit, Math.round(r.daily || 0), Math.round(r.peak || 0)])] }]}
      >
        {!rateMissing && !error && <div className="mx-auto h-52 max-w-xs"><Doughnut data={{ labels: s.modes.map((m) => m[0]), datasets: [{ data: s.modes.map((m) => num(m[1])), backgroundColor: PALETTE }] }} options={{ plugins: { legend: { position: 'bottom' } } }} /></div>}
      </ResultCard>}
    />
  );
}
