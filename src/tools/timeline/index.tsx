import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { SelectField, TextField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { usePersisted } from '../../lib/storage';
import { PALETTE } from '../../lib/charts';

type Task = { name: string; start: string; days: string; group: string };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };

/** Example task lists. Durations are placeholders to edit, not official timelines. */
const TEMPLATES: Record<string, { label: string; tasks: [string, string, number][] }> = {
  masterplan: { label: 'Master plan', tasks: [['Inception', 'Setup', 21], ['Surveys: land use, socio-economic, traffic', 'Surveys', 60], ['Existing situation analysis', 'Analysis', 30], ['Population and demand projections', 'Analysis', 21], ['Vision, goals and options', 'Plan', 30], ['Draft master plan and zoning', 'Plan', 45], ['Public consultation and hearing', 'Approval', 30], ['Revise and submit for approval', 'Approval', 30]] },
  scheme: { label: 'Housing scheme approval', tasks: [['Site, ownership and master plan check', 'Preparation', 14], ['Topographic survey and soil report', 'Preparation', 30], ['Layout plan on khasra plan', 'Design', 30], ['Submit application and documents', 'Approval', 7], ['Scrutiny and public notice for objections', 'Approval', 30], ['Technical clearance of layout', 'Approval', 30], ['Services designs approval (water, sewer, roads, power)', 'Approval', 60], ['Transfer and mortgage deeds', 'Approval', 21], ['Approval letter', 'Approval', 14], ['Development works', 'Delivery', 365]] },
  feasibility: { label: 'Feasibility study', tasks: [['Scope and data needs', 'Setup', 7], ['Site and market survey', 'Surveys', 21], ['Planning and regulatory check', 'Analysis', 14], ['Concept layout and areas', 'Design', 14], ['Cost estimate', 'Analysis', 10], ['Financial model and sensitivity', 'Analysis', 10], ['Report and presentation', 'Report', 10]] },
  fyp: { label: 'Final year project (FYP)', tasks: [['Topic and supervisor approval', 'Proposal', 14], ['Literature review', 'Proposal', 30], ['Proposal defence', 'Proposal', 7], ['Questionnaire and sampling', 'Fieldwork', 14], ['Field survey', 'Fieldwork', 30], ['Data entry and analysis', 'Analysis', 30], ['Proposals and maps', 'Analysis', 30], ['Thesis writing', 'Writing', 45], ['Final defence', 'Writing', 7]] },
};

function fromTemplate(key: string, start: string): Task[] {
  let cur = start;
  return TEMPLATES[key].tasks.map(([name, group, days]) => { const t = { name, group, start: cur, days: String(days) }; cur = addDays(cur, days); return t; });
}

export default function Timeline() {
  const today = iso(new Date());
  const [s, set, reset] = usePersisted('timeline', { title: 'My project', template: 'fyp', start: today, tasks: fromTemplate('fyp', today) as Task[] });
  const valid = s.tasks.filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t.start) && Number(t.days) > 0);
  const error = valid.length !== s.tasks.length ? 'Each task needs a valid start date and a duration of at least 1 day.' : s.tasks.length === 0 ? 'Add at least one task.' : null;
  const startMs = valid.length ? Math.min(...valid.map((t) => +new Date(t.start + 'T00:00:00'))) : 0;
  const endMs = valid.length ? Math.max(...valid.map((t) => +new Date(addDays(t.start, Number(t.days)) + 'T00:00:00'))) : 0;
  const span = Math.max(1, (endMs - startMs) / 86400000);
  const groups = [...new Set(s.tasks.map((t) => t.group))];
  const setT = (i: number, k: keyof Task, v: string) => set({ ...s, tasks: s.tasks.map((t, ti) => (ti === i ? { ...t, [k]: v } : t)) });
  const move = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= s.tasks.length) return; const a = [...s.tasks]; [a[i], a[j]] = [a[j], a[i]]; set({ ...s, tasks: a }); };
  const cell = 'min-w-0 rounded-md border border-navy-950/[0.14] px-2 py-1 text-sm';
  const months: { label: string; left: number }[] = [];
  if (valid.length) { const d = new Date(startMs); d.setDate(1); while (+d <= endMs) { const left = ((+d - startMs) / 86400000 / span) * 100; if (left >= 0) months.push({ label: d.toLocaleString('en', { month: 'short', year: '2-digit' }), left }); d.setMonth(d.getMonth() + 1); } }

  return (
    <ToolPage id="timeline" onReset={reset} wide
      intro="A simple Gantt chart. Start from a template (master plan, housing scheme approval, feasibility study, FYP), then edit tasks, dates and durations. Saved on this device."
      inputs={<div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_220px_160px_auto] sm:items-end">
          <TextField label="Project title" value={s.title} onChange={(v) => set({ ...s, title: v })} />
          <SelectField label="Template" value={s.template} onChange={(v) => set({ ...s, template: v })} options={Object.entries(TEMPLATES).map(([k, v]) => ({ value: k, label: v.label }))} />
          <div className="flex flex-col gap-1"><label className="text-sm font-medium text-slate-700" htmlFor="tl-start">Start date</label><input id="tl-start" type="date" value={s.start} onChange={(e) => set({ ...s, start: e.target.value })} className={cell} /></div>
          <button type="button" onClick={() => { if (window.confirm('Replace your current tasks with this template?')) set({ ...s, tasks: fromTemplate(s.template, s.start) }); }} className="h-10 rounded-[10px] px-4 text-sm text-navy-950 ring-1 ring-navy-950/[0.14] transition-colors duration-150 hover:bg-slate-100">Load template</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Task</th><th>Group</th><th>Start</th><th>Days</th><th>End</th><th /></tr></thead>
            <tbody>{s.tasks.map((t, i) => (
              <tr key={i}>
                <td className="py-0.5 pr-1"><input aria-label="Task" value={t.name} onChange={(e) => setT(i, 'name', e.target.value)} className={`${cell} w-full`} /></td>
                <td className="pr-1"><input aria-label="Group" value={t.group} onChange={(e) => setT(i, 'group', e.target.value)} className={`${cell} w-28`} /></td>
                <td className="pr-1"><input aria-label="Start" type="date" value={t.start} onChange={(e) => setT(i, 'start', e.target.value)} className={cell} /></td>
                <td className="pr-1"><input aria-label="Days" inputMode="numeric" value={t.days} onChange={(e) => setT(i, 'days', e.target.value)} className={`${cell} w-16`} /></td>
                <td className="whitespace-nowrap pr-1 text-xs text-slate-500">{Number(t.days) > 0 && t.start ? addDays(t.start, Number(t.days) - 1) : '-'}</td>
                <td className="whitespace-nowrap">
                  <button type="button" aria-label="Move up" onClick={() => move(i, -1)} className="p-0.5 text-slate-400 hover:text-navy-950"><ArrowUp size={14} /></button>
                  <button type="button" aria-label="Move down" onClick={() => move(i, 1)} className="p-0.5 text-slate-400 hover:text-navy-950"><ArrowDown size={14} /></button>
                  <button type="button" aria-label="Remove" onClick={() => set({ ...s, tasks: s.tasks.filter((_, ti) => ti !== i) })} className="p-0.5 text-slate-400 hover:text-[#a50e27]"><Trash2 size={14} /></button>
                </td>
              </tr>))}
            </tbody>
          </table>
        </div>
        <button type="button" onClick={() => { const last = s.tasks[s.tasks.length - 1]; set({ ...s, tasks: [...s.tasks, { name: 'New task', group: last?.group ?? 'General', start: last ? addDays(last.start, Number(last.days) || 1) : s.start, days: '7' }] }); }} className="inline-flex items-center gap-1 text-xs font-medium text-navy-950"><Plus size={14} /> Add task (after last)</button>
      </div>}
      result={<ResultCard title={s.title || 'Timeline'} fileName="fpro-timeline" error={error}
        inputs={s.tasks.map((t) => ({ label: t.name, value: `${t.start}, ${t.days} days` }))}
        results={valid.length ? [
          { label: 'Start', value: iso(new Date(startMs)), primary: true },
          { label: 'Finish', value: addDays(iso(new Date(endMs)), -1), primary: true },
          { label: 'Total duration', value: span, unit: 'days', primary: true, digits: 0, note: `${(span / 7).toFixed(1)} weeks` },
          { label: 'Tasks', value: s.tasks.length, digits: 0 },
        ] : []}
        method="Calendar scheduling (start + duration)"
        formula={['end = start + duration - 1 day', 'project span = latest end - earliest start']}
        sources={[formulaSource('Gantt chart scheduling')]}
        assumptions={['Template durations are examples only, not official processing times. Statutory periods (e.g. objection periods) are in the Rules library.', 'Calendar days, no holidays removed.']}
        extraSheets={[{ name: 'Tasks', rows: [['Task', 'Group', 'Start', 'Days', 'End'], ...s.tasks.map((t) => [t.name, t.group, t.start, Number(t.days), Number(t.days) > 0 ? addDays(t.start, Number(t.days) - 1) : ''])] }]}
      >
        {valid.length > 0 && (
          <div className="overflow-x-auto">
            <div className="min-w-[640px]">
              <div className="relative ml-44 h-5 border-b border-navy-950/[0.08] text-[10px] text-slate-500">{months.map((m) => <span key={m.label + m.left} className="absolute top-0 border-l border-navy-950/[0.08] pl-1" style={{ left: `${m.left}%` }}>{m.label}</span>)}</div>
              {s.tasks.map((t, i) => {
                const left = ((+new Date(t.start + 'T00:00:00') - startMs) / 86400000 / span) * 100;
                const width = (Number(t.days) / span) * 100;
                const color = PALETTE[groups.indexOf(t.group) % PALETTE.length];
                return (
                  <div key={i} className="group flex items-center gap-2 py-0.5">
                    <span className="w-42 shrink-0 truncate text-xs text-slate-700" title={t.name}>{t.name}</span>
                    <div className="relative h-5 flex-1 rounded bg-slate-50">
                      <div className="absolute inset-y-0.5 rounded-[3px]" style={{ left: `${left}%`, width: `${Math.max(width, 0.6)}%`, background: color }} title={`${t.start} · ${t.days} days`} />
                    </div>
                  </div>
                );
              })}
              <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-600">{groups.map((g, i) => <span key={g} className="inline-flex items-center gap-1"><i className="inline-block h-2.5 w-3 rounded" style={{ background: PALETTE[i % PALETTE.length] }} />{g}</span>)}</div>
            </div>
          </div>
        )}
      </ResultCard>}
    />
  );
}
