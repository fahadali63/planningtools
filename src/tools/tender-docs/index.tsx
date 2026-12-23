import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FileDown, Plus, Printer, X } from 'lucide-react';
import { ToolPage, FieldGroup } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { Segmented, SelectField, TextField } from '../../components/InputField';
import { Pill } from '../../components/ui';
import { usePersisted } from '../../lib/storage';
import { save } from '../../lib/landOutput';
import { TEMPLATES } from '../../data/tenderTemplates';
import { KIND, build, check, missing, toDocx, toHtml, type Kind, type Tender } from '../../calc/tender';

type Text = { [K in keyof Tender]: Tender[K] extends string ? K : never }[keyof Tender];
type Rows = 'outputs' | 'team' | 'marks';
const EMPTY: Tender & { template: string } = {
  template: 'master', kind: 'eoi', client: '', officer: '', address: '', phone: '', email: '', website: '', reference: '', project: '', location: '', background: '', goal: '', objectives: '', scope: '', months: '',
  rules: '', bodies: 'PCATP and PEC', issued: '', queries: '', due: '', dueTime: '', opening: '', openTime: '', validity: '', copies: '', members: '', minDays: '',
  outputs: [{ name: '', week: '', pay: '' }], team: [{ role: '', degree: '', years: '', months: '' }],
  marks: [{ name: 'Similar assignments completed', marks: '', how: 'Marks for each assignment of similar size and type, with proof' }, { name: 'Key experts', marks: '', how: 'Marks for qualification and years of experience' }, { name: 'Financial strength', marks: '', how: 'Marks for average yearly turnover and profit' }],
  pass: '', shortlist: '', firmYears: '', accounts: '',
};
const box = 'w-full rounded-xl border border-transparent bg-slate-100 px-3 py-2.5 text-[14px] outline-none focus:border-coral', cell = 'h-10 w-full min-w-0 rounded-lg border border-transparent bg-slate-100 px-2.5 text-[13px] outline-none focus:border-coral';

function Area({ label, value, onChange, rows = 4, help }: { label: string; value: string; onChange: (v: string) => void; rows?: number; help?: string }) {
  return <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-navy-950">{label}</span><textarea aria-label={label} value={value} rows={rows} onChange={(e) => onChange(e.target.value)} className={box} />{help && <span className="text-[12px] text-slate-600">{help}</span>}</label>;
}
function Table({ title, cols, rows, onChange, add }: { title: string; cols: { key: string; label: string; w: string; num?: boolean }[]; rows: Record<string, string>[]; onChange: (r: Record<string, string>[]) => void; add: string }) {
  const grid = { gridTemplateColumns: `${cols.map((c) => `minmax(0,${c.w})`).join(' ')} 32px` };
  return <div role="group" aria-label={title}><h3 className="mb-2 text-[13px] font-medium text-navy-950">{title}</h3><div className="space-y-2"><div className="grid gap-2 text-[12px] text-slate-600" style={grid} aria-hidden>{cols.map((c) => <span key={c.key}>{c.label}</span>)}</div>
    {rows.map((r, i) => <div key={i} className="grid items-center gap-2" style={grid}>{cols.map((c) => <input key={c.key} aria-label={`${c.label}, row ${i + 1}`} value={r[c.key]} type={c.num ? 'number' : 'text'} min={c.num ? 0 : undefined} step="any" onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, [c.key]: e.target.value } : x)))} className={cell} />)}<button type="button" aria-label={`Remove row ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} className="grid h-8 w-8 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-navy-950"><X size={15} strokeWidth={1.75} /></button></div>)}</div>
    <div className="mt-2"><Pill small kind="secondary" icon={Plus} onClick={() => onChange([...rows, Object.fromEntries(cols.map((c) => [c.key, '']))])}>{add}</Pill></div></div>;
}

export default function TenderDocs() {
  const [d, set, reset] = usePersisted('tender-docs', EMPTY), [ask, setAsk] = useState(false), frame = useRef<HTMLIFrameElement>(null), bid = d.kind !== 'tor';
  const put = (o: Partial<typeof EMPTY>) => set((p) => ({ ...p, ...o })), f = (k: Text, label: string, placeholder?: string) => <TextField label={label} value={d[k]} placeholder={placeholder} onChange={(v) => put({ [k]: v })} />;
  const n = (k: Text, label: string) => <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-navy-950">{label}</span><input type="number" min={0} step="any" value={d[k]} onChange={(e) => put({ [k]: e.target.value })} className={`${box} h-12`} /></label>;
  const when = (k: Text, label: string, type = 'date') => <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium text-navy-950">{label}</span><input type={type} value={d[k]} onChange={(e) => put({ [k]: e.target.value })} className={`${box} h-12`} /></label>;
  const rows = (k: Rows) => ({ rows: d[k] as unknown as Record<string, string>[], onChange: (r: Record<string, string>[]) => put({ [k]: r } as unknown as Partial<typeof EMPTY>) });
  const fill = () => { const t = TEMPLATES[d.template]; put({ goal: t.goal, objectives: t.objectives.join('\n'), scope: t.scope.join('\n'), outputs: t.outputs.map((name) => ({ name, week: '', pay: '' })), team: t.team.map((role) => ({ role, degree: '', years: '', months: '' })) }); setAsk(false); };
  const used = !!(d.goal || d.objectives || d.scope || d.outputs.some((x) => x.name) || d.team.some((x) => x.role));
  const doc = useMemo(() => build(d), [d]), left = useMemo(() => missing(doc), [doc]), c = useMemo(() => check(d), [d]), foot = `${KIND[d.kind].short}${d.project ? `: ${d.project}` : ''}`, [html, setHtml] = useState('');
  useEffect(() => { const t = setTimeout(() => setHtml(toHtml(doc, foot)), 250); return () => clearTimeout(t); }, [doc, foot]);
  const file = `${KIND[d.kind].short}_${d.project || 'document'}`.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 80), Head = ({ children }: { children: ReactNode }) => <h2 className="head-3 border-t border-slate-200 pt-5">{children}</h2>;
  const pay = c.pay, marksOk = Math.abs(c.marks - 100) < 0.01;

  return (
    <ToolPage id="tender-docs" onReset={reset} wide
      intro="Fill in the project once and get a request for expression of interest, terms of reference or a pre-qualification document, with the forms that firms fill in. Download it as a Word file and edit it freely. Your entries stay on this device."
      inputs={<>
        <Segmented<Kind> label="Document" value={d.kind} onChange={(kind) => put({ kind })} options={(['eoi', 'tor', 'pq'] as Kind[]).map((k) => ({ value: k, label: KIND[k].short }))} />
        <div className="flex flex-wrap items-end gap-3"><SelectField className="min-w-[220px] flex-1" label="Starting text for" value={d.template} onChange={(template) => { put({ template }); setAsk(false); }} options={Object.entries(TEMPLATES).map(([value, t]) => ({ value, label: t.name }))} />{!ask && <Pill kind="secondary" onClick={() => (used ? setAsk(true) : fill())}>Use this text</Pill>}</div>
        {ask && <div role="alert" className="rounded-[20px] bg-slate-100 p-4 text-[13px]"><p>This replaces your goal, objectives, scope, outputs and experts.</p><div className="mt-3 flex gap-2"><Pill small onClick={fill}>Replace them</Pill><Pill small kind="secondary" onClick={() => setAsk(false)}>Keep mine</Pill></div></div>}
        <Head>Project</Head>
        {f('project', 'Name of the project')}<FieldGroup>{f('location', 'Location or study area')}{f('reference', 'Reference number (optional)')}</FieldGroup>
        <Area label="Background" value={d.background} onChange={(background) => put({ background })} help="Why the project is needed and what was done before" /><Area label="Goal" rows={2} value={d.goal} onChange={(goal) => put({ goal })} />
        <Area label="Objectives, one on each line" value={d.objectives} onChange={(objectives) => put({ objectives })} /><Area label={bid ? 'Scope of services, one on each line' : 'Tasks, one on each line'} rows={7} value={d.scope} onChange={(scope) => put({ scope })} />
        <FieldGroup>{n('months', 'Time for the assignment, months')}{n('copies', 'Printed copies')}</FieldGroup>
        <Table title="Outputs" add="Add an output" cols={[{ key: 'name', label: 'Output', w: '3fr' }, { key: 'week', label: 'Due week', w: '1fr', num: true }, ...(bid ? [] : [{ key: 'pay', label: 'Payment %', w: '1fr', num: true }])]} {...rows('outputs')} />
        <Table title="Experts" add="Add an expert" cols={[{ key: 'role', label: 'Expert', w: '2.4fr' }, { key: 'degree', label: 'Qualification', w: '1.6fr' }, { key: 'years', label: 'Years', w: '0.8fr', num: true }, ...(bid ? [] : [{ key: 'months', label: 'Months', w: '0.8fr', num: true }])]} {...rows('team')} />
        <Head>Client</Head>
        <FieldGroup>{f('client', 'Name of the client')}{f('officer', 'Officer in charge (title)')}{f('phone', 'Phone')}{f('email', 'Email')}</FieldGroup>{f('address', 'Address')}<FieldGroup>{f('website', 'Website (optional)')}{when('issued', 'Date of issue')}</FieldGroup>
        <Head>Rules</Head>
        {f('rules', 'Procurement rules that apply', 'Name and year of the rules')}<p className="text-[12px] text-slate-600">Not in library: enter value. Procurement rules are not in the FPro library, so take their name, the minimum response time and other limits from the official text.</p>
        {bid && <>
          {f('bodies', 'Professional registration required')}<FieldGroup>{n('minDays', 'Minimum response time in your rules, days')}{n('validity', 'Validity after the last date, days')}{n('members', 'Most members in a joint venture')}{n('firmYears', 'Minimum years of the firm')}{n('accounts', 'Years of audited accounts')}</FieldGroup>
          <Head>Dates</Head><FieldGroup>{when('queries', 'Last date for questions')}<span className="hidden sm:block" />{when('due', 'Last date to submit')}{when('dueTime', 'Time', 'time')}{when('opening', 'Opening date')}{when('openTime', 'Time', 'time')}</FieldGroup>
          <Head>Marks</Head><Table title="Criteria" add="Add a criterion" cols={[{ key: 'name', label: 'Criterion', w: '1.6fr' }, { key: 'how', label: 'How marks are given', w: '2.4fr' }, { key: 'marks', label: 'Marks', w: '0.7fr', num: true }]} {...rows('marks')} /><FieldGroup>{n('pass', 'Minimum marks')}{n('shortlist', 'Most firms to short-list (optional)')}</FieldGroup>
        </>}
      </>}
      result={<>
        {c.problems.length > 0 && <div role="alert" className="mb-5 rounded-[20px] bg-bad-soft p-4 text-sm text-bad">{c.problems.map((x) => <p key={x}>{x}</p>)}</div>}
        <section className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="head-3">{KIND[d.kind].name}</h2><div className="flex flex-wrap gap-2"><Pill small kind="accent" icon={FileDown} onClick={() => save(`${file}.docx`, toDocx(doc, foot), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')}>Word file</Pill><Pill small kind="secondary" icon={Printer} onClick={() => frame.current?.contentWindow?.print()}>Print or PDF</Pill></div></div>
          <p className="mt-1 text-[13px] text-slate-600">{left.length ? `Still to enter: ${left.slice(0, 6).join(', ')}${left.length > 6 ? ` and ${left.length - 6} more` : ''}. They are marked yellow.` : 'Everything is filled in.'}</p>
          <iframe ref={frame} title="Preview of the document" sandbox="allow-same-origin allow-modals" srcDoc={html} className="paper mt-4 h-[720px] w-full rounded-2xl border border-slate-200 bg-white" />
        </section>
        <div className="mt-5"><ResultCard title="Check of the document" fileName="fpro-tender-check"
          inputs={[{ label: 'Document', value: KIND[d.kind].name }, { label: 'Project', value: d.project || 'Not entered' }, { label: 'Client', value: d.client || 'Not entered' }, { label: 'Rules', value: d.rules || 'Not entered' }]}
          results={[{ label: 'Still to enter', value: left.length, digits: 0, primary: true, note: left.length ? 'Marked yellow in the document' : 'Complete' }, ...(bid ? [{ label: 'Total marks', value: c.marks, digits: 1, tone: c.marks ? (marksOk ? 'good' as const : 'bad' as const) : undefined, note: 'Should be 100' }, { label: 'Days to respond', value: Number.isFinite(c.days) ? c.days : 'Enter the dates', digits: 0, note: d.minDays ? `Your rules: at least ${d.minDays}` : 'Minimum: not in library, enter value' }] : [{ label: 'Total payments', value: pay, unit: '%', digits: 1, tone: pay ? (Math.abs(pay - 100) < 0.01 ? 'good' as const : 'bad' as const) : undefined, note: 'Should be 100%' }, { label: 'Person-months', value: c.months, digits: 1 }])]}
          method="Document assembled from your entries" formula={['total marks = sum of the marks of all criteria', 'days to respond = last date to submit - date of issue', 'person-months = sum over all experts']}
          sources={[formulaSource('Usual parts of consultancy procurement documents. The wording was written for FPro and quotes no regulation')]}
          assumptions={['The text is a draft. Have the procurement and legal sections of the client check it before it is issued.', 'The starting text has no numbers. Every date, mark, limit and qualification is yours to set.', 'In Word, the page numbers in the contents list appear after you select all (Ctrl A) and press F9.', 'Forms contain blanks for the firms to fill in. These are not counted as missing.']}
        /></div>
      </>}
    />
  );
}
