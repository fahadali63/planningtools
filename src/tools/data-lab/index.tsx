import { useEffect, useMemo, useState } from 'react';
import { Bar, Scatter } from 'react-chartjs-2';
import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { dataSource, formulaSource } from '../../components/SourceBadge';
import { NumberField, SelectField, TextField } from '../../components/InputField';
import { Chip, Pill } from '../../components/ui';
import { crossCheck, forest, importance, linear, type Model } from '../../calc/learn';
import { PALETTE } from '../../lib/charts';
import { fmt } from '../../lib/format';
import { save } from '../../lib/landOutput';
import { loadIndex, loadRows, nice, type Cell, type DataSet } from '../../lib/pakdata';

interface Learnt { model: Model; kind: string; r2: number; other: { kind: string; r2: number }; mae: number; range: [number, number]; share: number[]; used: number; y: number[]; predicted: number[]; mid: number[] }
export default function DataLab() {
  const [index, setIndex] = useState<{ from: string; sets: DataSet[] } | null>(null), [id, setId] = useState('census_districts'), [rows, setRows] = useState<Cell[][]>([]), [err, setErr] = useState<string | null>(null);
  const [find, setFind] = useState(''), [sort, setSort] = useState<[number, boolean] | null>(null), [target, setTarget] = useState(''), [inputs, setInputs] = useState<string[]>([]), [done, setDone] = useState<Learnt | null>(null), [busy, setBusy] = useState(false), [ask, setAsk] = useState<string[]>([]), [shown, setShown] = useState('');
  useEffect(() => { loadIndex().then(setIndex, (e) => setErr((e as Error).message)); }, []);
  const set = index?.sets.find((s) => s.id === id);
  useEffect(() => { if (!set) return; let on = true; setRows([]); setDone(null); setSort(null); setFind(''); setTarget(set.target); setInputs(set.inputs); setShown(set.target); loadRows(set.id).then((r) => on && setRows(r), (e) => on && setErr((e as Error).message)); return () => { on = false; }; }, [set]);
  const at = (n: string) => set?.cols.findIndex((c) => c.name === n) ?? -1, label = (r: Cell[]) => set?.label.map((l) => r[at(l)]).join(', ') ?? '';
  const seen = useMemo(() => { const q = find.trim().toLowerCase(), r = q ? rows.filter((x) => x.some((c) => String(c ?? '').toLowerCase().includes(q))) : [...rows]; if (sort) r.sort((a, b) => { const [i, up] = sort, x = a[i], y = b[i]; return x === null ? 1 : y === null ? -1 : (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * (up ? 1 : -1); }); return r; }, [rows, find, sort]);
  const top = useMemo(() => { const i = at(shown); return i < 0 ? [] : seen.filter((r) => typeof r[i] === 'number').sort((a, b) => (b[i] as number) - (a[i] as number)).slice(0, 15); }, [seen, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!set) return <ToolPage id="data-lab" intro="Loading the data tables." inputs={null} result={<p role="status" className="text-sm text-slate-600">{err ?? 'Loading…'}</p>} wide />;

  const numeric = set.cols.filter((c) => c.num), learn = () => {
    setBusy(true); setErr(null); setDone(null);
    setTimeout(() => {
      try {
        const t = at(target), xs = inputs.map(at); let use = rows.filter((r) => [t, ...xs].every((i) => typeof r[i] === 'number')); if (use.length < 30) throw new Error('Fewer than 30 rows have all of these values. Pick other columns.');
        if (use.length > 1200) use = use.filter((_, i) => i % Math.ceil(use.length / 1200) === 0);
        const X = use.map((r) => xs.map((i) => r[i] as number)), y = use.map((r) => r[t] as number), g = use.map((r) => String(r[at(set.label[0])])), groups = new Set(g).size >= 5 ? g : use.map((_, i) => String(i));
        const a = crossCheck(X, y, groups, linear), b = crossCheck(X, y, groups, (p, q) => forest(p, q, 60)), better = b.r2 > a.r2, s = better ? b : a, model = better ? forest(X, y) : linear(X, y), mid = xs.map((_, j) => { const v = X.map((r) => r[j]).sort((p, q) => p - q); return v[v.length >> 1]; });
        setAsk(mid.map(String)); setDone({ model, kind: better ? 'Random forest' : 'Straight-line model', r2: s.r2, other: { kind: better ? 'Straight-line model' : 'Random forest', r2: better ? a.r2 : b.r2 }, mae: s.mae, range: [Math.min(...y), Math.max(...y)], share: importance(model, X, y), used: use.length, y, predicted: s.predicted, mid });
      } catch (e) { setErr((e as Error).message); } setBusy(false);
    }, 30);
  };
  const guess = done && ask.every((v) => v !== '' && Number.isFinite(+v)) ? done.model.predict(ask.map(Number)) : null, card = 'rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7', grade = done ? (done.r2 >= 0.7 ? 'Strong pattern' : done.r2 >= 0.4 ? 'Some pattern' : done.r2 > 0.1 ? 'Weak pattern' : 'No useful pattern') : '';
  const csv = () => `\ufeff${[set.cols.map((c) => c.name), ...seen].map((r) => r.map((c) => (/[",\n]/.test(String(c ?? '')) ? `"${String(c).replace(/"/g, '""')}"` : c ?? '')).join(',')).join('\n')}\n\n"Source: ${set.source}. Licence: ${set.licence}. Prepared by ${index!.from}"`;
  return (
    <ToolPage id="data-lab" wide
      intro="Real Pakistan data for planning studies: the 2023 census, city growth, crops, floods, climate, air quality and more. Look it up, chart it, download it, then let the computer look for a pattern and test it on rows it has not seen. Everything runs offline on your device."
      inputs={<>
        <div className="flex flex-wrap gap-2">{index!.sets.map((s) => <Chip key={s.id} active={s.id === id} onClick={() => setId(s.id)}>{s.title}</Chip>)}</div>
        <p className="text-sm text-slate-600"><b className="text-navy-950">{fmt(set.rows, 0)} rows.</b> {set.note} Source: {set.source}. Licence: {set.licence}.</p>
        <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]"><TextField label="Find in this table" value={find} onChange={setFind} placeholder="For example Lahore or Sindh" /><SelectField label="Show in the chart" value={shown} onChange={setShown} options={numeric.map((c) => ({ value: c.name, label: nice(c.name) }))} /><Pill kind="secondary" onClick={() => save(`pakistan_${set.id}.csv`, csv(), 'text/csv')}>Download CSV</Pill></div>
        <div className="max-h-[430px] overflow-auto rounded-[20px] border border-slate-200" tabIndex={0} role="region" aria-label={set.title}><table className="w-full text-[13px]"><thead className="sticky top-0 bg-slate-100 text-left"><tr>{set.cols.map((c, i) => <th key={c.name} aria-sort={sort?.[0] === i ? (sort[1] ? 'ascending' : 'descending') : undefined} className="whitespace-nowrap p-0 font-semibold"><button type="button" className="w-full px-3 py-2.5 text-left hover:text-coral-text" onClick={() => setSort([i, sort?.[0] === i ? !sort[1] : !c.num])}>{nice(c.name)}{sort?.[0] === i ? (sort[1] ? ' ↑' : ' ↓') : ''}</button></th>)}</tr></thead><tbody>{seen.slice(0, 200).map((r, i) => <tr key={i} className="border-t border-slate-200">{r.map((c, j) => <td key={j} className={`whitespace-nowrap px-3 py-2 ${set.cols[j].num ? 'num text-right' : ''}`}>{c === null ? '' : typeof c === 'number' ? (/year|month$/.test(set.cols[j].name) ? c : fmt(c, 3)) : c}</td>)}</tr>)}</tbody></table></div>
        <p className="text-[13px] text-slate-600">{seen.length > 200 ? `The first 200 of ${fmt(seen.length, 0)} rows are shown. The download has all of them.` : `${fmt(seen.length, 0)} rows shown.`}</p>
      </>}
      result={<>
        <section className={card}><h2 className="head-3">Highest {nice(shown).toLowerCase()}</h2><div className="mt-4" style={{ height: 60 + top.length * 24 }}><Bar options={{ indexAxis: 'y', plugins: { legend: { display: false } }, scales: { y: { ticks: { autoSkip: false } } } }} data={{ labels: top.map((r) => label(r).slice(0, 34)), datasets: [{ label: nice(shown), data: top.map((r) => r[at(shown)] as number), backgroundColor: PALETTE[1] }] }} /></div></section>
        <section className={`no-print mt-5 ${card}`}><p className="eyebrow text-coral-text">Step 2</p><h2 className="head-3 mt-1.5">Learn a pattern</h2><p className="mt-2 text-sm text-slate-600">Choose what to predict and what to predict it from. Leave out columns that are part of the answer, such as male literacy when predicting literacy.</p>
          <div className="mt-5 max-w-md"><SelectField label="Predict this" value={target} onChange={(v) => { setTarget(v); setInputs(inputs.filter((x) => x !== v)); setDone(null); }} options={numeric.map((c) => ({ value: c.name, label: nice(c.name) }))} /></div>
          <p className="mb-2 mt-5 text-sm font-semibold">From these</p><div className="flex flex-wrap gap-2">{numeric.filter((c) => c.name !== target).map((c) => <Chip key={c.name} active={inputs.includes(c.name)} onClick={() => { setDone(null); setInputs(inputs.includes(c.name) ? inputs.filter((x) => x !== c.name) : [...inputs, c.name]); }}>{nice(c.name)}</Chip>)}</div>
          <div className="mt-6"><Pill kind="accent" arrow onClick={learn} disabled={busy || !inputs.length || !rows.length}>{busy ? 'Learning' : 'Learn and test'}</Pill></div>
          {done && <div className="mt-7 border-t border-slate-200 pt-6"><h3 className="text-base font-semibold">Try your own values</h3><div className="mt-4 grid gap-4 sm:grid-cols-3">{inputs.map((n, j) => <NumberField key={n} label={nice(n)} value={ask[j] ?? ''} min={-1e12} onChange={(v) => setAsk(ask.map((a, k) => (k === j ? v : a)))} />)}</div></div>}
        </section>
        {done && <section className={`mt-5 ${card}`}><h2 className="head-3">Real against predicted</h2><p className="mt-1 text-[13px] text-slate-600">Each dot is one row the model had not seen. Dots on the line are perfect.</p><div className="mt-4 h-[340px]"><Scatter options={{ plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: `Real ${nice(target).toLowerCase()}` } }, y: { title: { display: true, text: 'Predicted' } } } }} data={{ datasets: [{ label: 'Rows', data: done.y.map((v, i) => ({ x: v, y: done.predicted[i] })), backgroundColor: 'rgba(242,92,84,.65)', pointRadius: 3.5 }, { label: 'Perfect', type: 'line' as never, data: done.range.map((v) => ({ x: v, y: v })), borderColor: PALETTE[2], borderDash: [5, 5], pointRadius: 0 }] }} /></div></section>}
        <div className="mt-5"><ResultCard title="What the data shows" fileName={`fpro-data-lab-${set.id}`} error={err} empty={done ? null : 'Choose the columns above and press Learn and test.'}
          inputs={[{ label: 'Table', value: set.title }, { label: 'Predicted', value: nice(target) }, { label: 'From', value: inputs.map(nice).join(', ') || 'Nothing chosen' }]}
          results={done ? [{ label: 'Variation explained on unseen rows (R²)', value: Math.max(done.r2, 0) * 100, unit: '%', digits: 0, primary: true, note: grade }, { label: 'Usual error', value: done.mae, digits: 2, primary: true, note: `The values run from ${fmt(done.range[0], 1)} to ${fmt(done.range[1], 1)}` }, ...(guess !== null ? [{ label: `Prediction: ${nice(target)}`, value: guess, digits: 2, primary: true, note: done.r2 <= 0.1 ? 'Do not use this. The model found no pattern.' : 'For the values you typed' }] : []), { label: 'Better model', value: done.kind, note: `${done.other.kind}: ${fmt(Math.max(done.other.r2, 0) * 100, 0)}%` }, { label: 'Rows used', value: done.used, digits: 0 }, ...inputs.map((n, j) => ({ label: `Weight of ${nice(n).toLowerCase()}`, value: done.share[j] * 100, unit: '%', digits: 0 }))] : []}
          method="Standard formula: ridge regression, random forest, 5-part cross-validation" formula={['R² = 1 - Σ(real - predicted)² / Σ(real - mean)²', 'usual error = mean of |real - predicted|', 'weight = growth of the error when one input is shuffled']}
          sources={[dataSource(`${set.source}. ${set.licence}. Columns selected${/^(river_flow|climate_normals|air_quality)$/.test(set.id) ? ' and days averaged' : ''} by FPro`), dataSource(`${index!.from}, MIT licence for its code`), formulaSource('Hoerl and Kennard 1970 (ridge regression); Breiman 2001 (random forest); Stone 1974 (cross-validation)')]}
          assumptions={['A pattern is not a cause. Better electricity and better schools often come together because of something else.', 'Rows with the same name stay together in the test, so a city is never tested on its own other years.', 'Predictions outside the range of the table are unreliable.', 'These tables are for study. They never replace a rule or standard from the FPro library.']} /></div>
      </>}
    />
  );
}
