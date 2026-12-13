import { Bar, Doughnut } from 'react-chartjs-2';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { NumberField, validateNumber } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { peakHour } from '../../calc/traffic';
import { fmt, num, pct } from '../../lib/format';
import { PALETTE } from '../../lib/charts';

const CLASSES = ['Car', 'Motorcycle', 'Rickshaw', 'Bus', 'Truck', 'Other'];
const SAMPLE = `07:00, 120, 210, 40, 6, 5, 9\n07:15, 150, 260, 45, 7, 4, 8\n07:30, 190, 330, 52, 9, 6, 10\n07:45, 220, 380, 60, 10, 5, 12\n08:00, 240, 410, 58, 11, 7, 11\n08:15, 210, 360, 55, 9, 6, 9\n08:30, 180, 300, 48, 8, 5, 8\n08:45, 160, 270, 44, 7, 4, 7`;

/** Parses "time, c1, c2, ..." lines (comma, tab or space separated). */
function parse(text: string) {
  const rows: { time: string; counts: number[] }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim(); if (!t) continue;
    const parts = t.split(/[,\t;]+|\s{2,}/).map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) throw new Error(`Line "${t}" needs a time and at least one count.`);
    const counts = parts.slice(1).map((p) => num(p));
    if (counts.some((c) => !(c >= 0))) throw new Error(`Line "${t}" has a missing or negative count.`);
    rows.push({ time: parts[0], counts });
  }
  return rows;
}

export default function TrafficCount() {
  const [s, set, reset] = usePersisted('traffic-count', { text: SAMPLE, dirA: '1200', dirB: '800' });
  let error: string | null = null;
  let rows: ReturnType<typeof parse> = [];
  let ph: ReturnType<typeof peakHour> | null = null;
  try { rows = parse(s.text); ph = peakHour(rows.map((r) => r.counts.reduce((a, c) => a + c, 0))); } catch (e) { error = (e as Error).message; }
  const dErr = validateNumber(s.dirA, { min: 0, allowEmpty: true }) || validateNumber(s.dirB, { min: 0, allowEmpty: true });
  error = error ?? dErr;
  const ncls = Math.max(0, ...rows.map((r) => r.counts.length));
  const peakRows = ph ? rows.slice(ph.startIndex, ph.startIndex + 4) : [];
  const comp = Array.from({ length: ncls }, (_, j) => peakRows.reduce((a, r) => a + (r.counts[j] ?? 0), 0));
  const a = num(s.dirA || '0'), b = num(s.dirB || '0');
  return (
    <ToolPage id="traffic-count" onReset={reset}
      intro="Paste or type 15-minute counts (time, then one count per vehicle class). Get the peak hour volume, peak hour factor, vehicle mix in the peak hour and the directional split."
      inputs={<>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700">15-minute counts <span className="font-normal text-slate-500">(time, {CLASSES.join(', ')})</span></label>
          <textarea value={s.text} onChange={(e) => set({ ...s, text: e.target.value })} rows={10} className="rounded-lg border border-navy-950/[0.14] px-3 py-2 font-mono text-xs" spellCheck={false} />
          <span className="text-xs text-slate-500">You can paste straight from Excel. Sample data shown; replace with your survey.</span>
        </div>
        <FieldGroup title="Directional split (peak hour, optional)">
          <NumberField label="Direction A volume" unit="veh/h" allowEmpty value={s.dirA} onChange={(v) => set({ ...s, dirA: v })} />
          <NumberField label="Direction B volume" unit="veh/h" allowEmpty value={s.dirB} onChange={(v) => set({ ...s, dirB: v })} />
        </FieldGroup>
      </>}
      result={<ResultCard title="Peak hour analysis" fileName="fpro-traffic-count" error={error}
        inputs={[{ label: 'Intervals', value: rows.length }, { label: 'Classes', value: ncls }, { label: 'Direction A / B', value: `${s.dirA} / ${s.dirB}` }]}
        results={ph ? [
          { label: 'Peak hour volume', value: ph.phv, unit: 'veh/h', primary: true, digits: 0 },
          { label: 'Peak hour factor (PHF)', value: ph.phf, primary: true, digits: 3 },
          { label: 'Peak hour', value: `${rows[ph.startIndex].time} - ${rows[Math.min(rows.length - 1, ph.startIndex + 3)].time} (+15 min)`, primary: true },
          { label: 'Peak 15-min count', value: ph.peak15, unit: 'veh', digits: 0 },
          { label: 'Peak 15-min flow rate', value: ph.peak15 * 4, unit: 'veh/h', digits: 0 },
          ...(a + b > 0 ? [{ label: 'Directional split', value: `${pct((a / (a + b)) * 100, 0)} / ${pct((b / (a + b)) * 100, 0)}` }] : []),
        ] : []}
        method="Peak hour from rolling sums of four 15-minute intervals"
        formula={['PHV = max over i of (q_i + q_i+1 + q_i+2 + q_i+3)', 'PHF = PHV / (4 x highest 15-min count in that hour)', 'directional split = A / (A + B)']}
        sources={[formulaSource('Peak hour factor (traffic engineering)')]}
        assumptions={['Counts are consecutive 15-minute intervals.', 'Class columns are in the order shown; extra columns are counted in totals.']}
        extraSheets={[{ name: 'Counts', rows: [['Time', ...CLASSES.slice(0, ncls), 'Total'], ...rows.map((r) => [r.time, ...r.counts, r.counts.reduce((x, y) => x + y, 0)])] }]}
      >
        {ph && (
          <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
            <div className="h-60"><Bar data={{ labels: rows.map((r) => r.time), datasets: [{ label: 'Vehicles per 15 min', data: rows.map((r) => r.counts.reduce((x, y) => x + y, 0)), backgroundColor: rows.map((_, i) => (i >= ph!.startIndex && i < ph!.startIndex + 4 ? '#1c1c1e' : '#b8b8bd')) }] }} options={{ plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: 'vehicles / 15 min' } } } }} /></div>
            <div className="h-60"><Doughnut data={{ labels: CLASSES.slice(0, ncls).concat(Array(Math.max(0, ncls - CLASSES.length)).fill('Other')), datasets: [{ data: comp, backgroundColor: PALETTE }] }} options={{ plugins: { legend: { position: 'bottom' }, title: { display: true, text: `Peak hour mix (${fmt(ph.phv, 0)} veh)` } } }} /></div>
          </div>
        )}
      </ResultCard>}
    />
  );
}
