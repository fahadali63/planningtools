import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Copy, FileSpreadsheet, Trash2 } from 'lucide-react';
import { TextField } from '../components/InputField';
import { STAGES, TOOLS } from '../data/tools';
import { readJson, writeJson } from '../lib/storage';
import { copyText, downloadExcel } from '../lib/export';
import { BottomBar, Footer, PageHeader, WRAP } from '../components/Shell';
import { Chip, Pill } from '../components/ui';

/** `priority` and `name` are kept so suggestions saved by the first version still open. */
interface Suggestion { id: string; date: string; type: string; tool: string; stage?: string; priority?: string; title: string; text: string; name?: string; email?: string }
const KEY = 'fpro:suggestions';
const TYPES = ['New tool', 'Improve a tool', 'Wrong or missing rule', 'Bug', 'Other'];
const TOOL_NAMES = TOOLS.map((t) => t.name).sort((a, b) => a.localeCompare(b));
const EMPTY = { type: TYPES[0], tool: '', stage: '', title: '', text: '', email: '' };
const about = (s: Suggestion) => TOOLS.find((t) => t.id === s.tool)?.name ?? STAGES.find((x) => x.id === s.stage)?.title ?? 'General';
const asText = (items: Suggestion[]) => items.map((s) => `[${s.date}] ${s.type} · ${about(s)}\n${s.title}\n${s.text}${s.name ? `\nFrom: ${s.name}` : ''}${s.email ? `\nReply to: ${s.email}` : ''}`).join('\n\n---\n\n');
const mail = (items: Suggestion[]) => { window.location.href = `mailto:?subject=${encodeURIComponent(items.length === 1 ? `FPro suggestion: ${items[0].title}` : 'FPro suggestions')}&body=${encodeURIComponent(asText(items).slice(0, 1800))}`; };

export default function Suggestions() {
  const [params] = useSearchParams();
  const [list, setList] = useState<Suggestion[]>(() => readJson<Suggestion[]>(KEY, []));
  const [f, setF] = useState({ ...EMPTY, title: params.get('title') ?? '' });
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { document.title = 'Suggest a tool · FPro Tools'; }, []);
  useEffect(() => { writeJson(KEY, list); }, [list]);
  const send = () => {
    const tool = TOOLS.find((t) => t.name.toLowerCase() === f.tool.trim().toLowerCase());
    if (!f.title.trim() && !f.text.trim()) { setError('Add a short name or some details first.'); return; }
    if (f.type !== TYPES[0] && f.tool.trim() && !tool) { setError('Pick a tool from the list, or leave that field empty.'); return; }
    const s = { id: String(Date.now()), date: new Date().toISOString().slice(0, 10), ...f, tool: f.type === TYPES[0] ? '' : tool?.id ?? '' };
    setError(null); setList([s, ...list]); setF({ ...EMPTY, email: f.email }); mail([s]);
  };
  const isNew = f.type === TYPES[0];
  return (
    <>
      <PageHeader back={{ to: '/app', label: 'Dashboard' }} crumb="Your ideas" title="Suggest a tool" text="Tell us what you keep working out by hand." />
      <main className={`${WRAP} grid items-start gap-8 pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)] lg:gap-12 lg:pt-12`}>
        <div className="space-y-7">
          <div><p className="mb-2.5 text-sm font-semibold">What kind of suggestion is it?</p><div className="flex flex-wrap gap-2">{TYPES.map((t) => <Chip key={t} active={f.type === t} onClick={() => setF({ ...f, type: t })}>{t}</Chip>)}</div></div>
          {!isNew && <TextField label="Which tool? (optional)" value={f.tool} onChange={(v) => { setF({ ...f, tool: v }); setError(null); }} placeholder="Type to search" list={TOOL_NAMES} />}
          <TextField label={isNew ? 'What should the tool be called?' : 'Short title'} value={f.title} onChange={(v) => setF({ ...f, title: v })} placeholder={isNew ? 'e.g. Metro fare model' : 'e.g. Add the Faisalabad building bylaws'} />
          <label className="block"><span className="mb-1.5 block text-sm font-semibold">{isNew ? 'What should it work out?' : 'What should change?'}</span>
            <textarea value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} rows={4} placeholder="Which document, clause or page? An example helps." className="w-full rounded-2xl border border-transparent bg-slate-100 px-4 py-3 text-[15px] font-medium leading-6 outline-none placeholder:font-normal placeholder:text-slate-500 focus:border-navy-950 focus:bg-white" /></label>
          <div><p className="mb-2.5 text-sm font-semibold">Which stage does it belong to?</p><div className="flex flex-wrap gap-2">{STAGES.map((s) => <Chip key={s.id} active={f.stage === s.id} onClick={() => setF({ ...f, stage: f.stage === s.id ? '' : s.id })}>{s.title}</Chip>)}</div></div>
          <TextField label="Your email, if you want a reply (optional)" value={f.email} onChange={(v) => setF({ ...f, email: v })} placeholder="name@example.com" />
          {error && <p role="alert" className="text-sm text-bad">{error}</p>}
          <div className="flex flex-wrap gap-2"><Pill arrow onClick={send}>Write the email</Pill><Pill kind="secondary" onClick={() => { setF(EMPTY); setError(null); }}>Clear</Pill></div>
        </div>
        <aside className="space-y-5">
          <section className="panel rounded-[28px] p-6 text-[#fff] sm:p-7"><h2 className="head-3">How suggestions work</h2>
            <ol className="mt-4 space-y-4">{['Your idea is saved on this device, in the list below.', 'Your email app opens with the text filled in. You choose who it goes to, and nothing is sent until you press Send.', 'You can also copy the list or save it to Excel and share it yourself.'].map((x, i) => <li key={x} className="flex gap-3.5 text-[15px] leading-6 text-white/70"><span className="font-mono text-xs leading-6 text-coral">0{i + 1}</span>{x}</li>)}</ol></section>
          <section className="rounded-[28px] border border-slate-200 p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2"><h2 className="head-3 mr-auto">Saved <span className="num font-mono text-sm font-normal text-slate-500">{list.length}</span></h2>
              {list.length > 0 && <><Pill small kind="secondary" icon={copied ? Check : Copy} onClick={async () => { setCopied(await copyText(asText(list))); setTimeout(() => setCopied(false), 1500); }}>{copied ? 'Copied' : 'Copy'}</Pill><Pill small kind="secondary" icon={FileSpreadsheet} onClick={() => downloadExcel('fpro-suggestions', [{ name: 'Suggestions', rows: [['Date', 'Kind', 'About', 'Title', 'Details', 'From', 'Email'], ...list.map((s) => [s.date, s.type, about(s), s.title, s.text, s.name ?? '', s.email ?? ''])] }])}>Excel</Pill></>}</div>
            {list.length === 0 ? <p className="mt-3 text-[15px] text-slate-600">No suggestions yet.</p> : (
              <ul className="mt-3 divide-y divide-slate-200">{list.map((s) => (
                <li key={s.id} className="flex items-start gap-2 py-3"><div className="min-w-0 flex-1"><p className="text-[15px] font-semibold">{s.title || '(no title)'}</p><p className="mt-0.5 text-xs text-slate-600">{s.date} · {s.type} · {about(s)}</p>{s.text && <p className="mt-1.5 whitespace-pre-wrap text-sm leading-5 text-slate-600">{s.text}</p>}<button type="button" onClick={() => mail([s])} className="mt-1.5 text-[13px] font-semibold underline underline-offset-4">Email this one</button></div>
                  <button type="button" aria-label="Delete suggestion" onClick={() => { if (window.confirm('Delete this suggestion?')) setList(list.filter((x) => x.id !== s.id)); }} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-bad"><Trash2 size={16} strokeWidth={1.75} /></button></li>))}</ul>)}
          </section>
        </aside>
      </main>
      <Footer /><BottomBar />
    </>
  );
}
