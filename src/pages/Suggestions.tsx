import { useEffect, useState } from 'react';
import { Copy, FileSpreadsheet, Mail, Trash2, Check } from 'lucide-react';
import { HoverHeading, Reveal } from '../components/motion';
import { SelectField, TextField } from '../components/InputField';
import { TOOLS } from '../data/tools';
import { readJson, writeJson } from '../lib/storage';
import { copyText, downloadExcel } from '../lib/export';

interface Suggestion { id: string; date: string; type: string; tool: string; priority: string; title: string; text: string; name: string }
const KEY = 'fpro:suggestions';
const TYPES = ['New tool', 'Improve a tool', 'Wrong or missing rule', 'Design or wording', 'Bug', 'Other'];
const TOOL_NAMES = TOOLS.map((t) => t.name).sort((a, b) => a.localeCompare(b));
const PRI = ['Nice to have', 'Important', 'Blocking my work'];

export default function Suggestions() {
  const [list, setList] = useState<Suggestion[]>(() => readJson<Suggestion[]>(KEY, []));
  const [f, setF] = useState({ type: TYPES[0], tool: '', priority: PRI[0], title: '', text: '', name: '' });
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { document.title = 'Suggestions · FPro'; }, []);
  useEffect(() => { writeJson(KEY, list); }, [list]);
  const toolName = (id: string) => TOOLS.find((t) => t.id === id)?.name ?? (id ? id : 'General');
  const asText = (items: Suggestion[]) => items.map((s) => `[${s.date}] ${s.type} · ${s.priority} · ${toolName(s.tool)}\n${s.title}\n${s.text}${s.name ? `\nFrom: ${s.name}` : ''}`).join('\n\n---\n\n');
  const add = () => {
    const tool = TOOLS.find((t) => t.name.toLowerCase() === f.tool.trim().toLowerCase());
    if (!f.title.trim() && !f.text.trim()) { setError('Add a short title or some details first'); return; }
    if (f.tool.trim() && !tool) { setError('Pick a tool from the list, or leave that field empty'); return; }
    setError(null);
    setList([{ id: String(Date.now()), date: new Date().toISOString().slice(0, 10), ...f, tool: tool?.id ?? '' }, ...list]);
    setF({ ...f, title: '', text: '' });
  };
  const mail = () => {
    const body = encodeURIComponent(asText(list).slice(0, 1800));
    window.location.href = `mailto:?subject=${encodeURIComponent('FPro suggestions')}&body=${body}`;
  };
  const btn = 'inline-flex h-9 items-center gap-1.5 rounded-full border border-navy-950/[0.1] bg-white px-3 text-sm hover:bg-slate-100 disabled:opacity-40';
  return (
    <Reveal className="mx-auto max-w-[1100px]">
      <header className="mb-8 max-w-3xl">
        <HoverHeading text="Suggestions" className="text-[32px] leading-[1.1] text-navy-950 sm:text-[40px]" />
        <p className="mt-3 text-[15px] leading-6 text-slate-600">Tell us what FPro should do next: a tool you need, a rule that is missing or wrong, something that is hard to use. Suggestions are kept in this browser. Copy them, export them to Excel, or open an email to send them to whoever maintains your copy of FPro.</p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-white bg-white p-5">
          <h2 className="mb-4 text-sm font-medium text-navy-950">New suggestion</h2>
          <div className="space-y-4">
            <SelectField label="Kind" value={f.type} onChange={(v) => setF({ ...f, type: v })} options={TYPES.map((t) => ({ value: t, label: t }))} />
            <TextField label="About which tool (optional)" value={f.tool} onChange={(v) => { setF({ ...f, tool: v }); setError(null); }} placeholder="Type to search" list={TOOL_NAMES} />
            <SelectField label="How important" value={f.priority} onChange={(v) => setF({ ...f, priority: v })} options={PRI.map((t) => ({ value: t, label: t }))} />
            <TextField label="Short title" value={f.title} onChange={(v) => setF({ ...f, title: v })} placeholder="e.g. Add Faisalabad building bylaws" />
            <label className="block">
              <span className="mb-1.5 block text-[13px] leading-5 text-navy-900">Details</span>
              <textarea value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} rows={6} placeholder="What should it do? Which document, clause or page? An example helps." className="w-full rounded-xl border border-navy-950/[0.14] px-3 py-2 text-sm leading-6 outline-none focus:border-navy-950/40" />
            </label>
            <TextField label="Your name (optional)" value={f.name} onChange={(v) => setF({ ...f, name: v })} />
            {error && <p role="alert" className="text-[13px] text-[#b3261e]">{error}</p>}
            <button type="button" onClick={add} className="h-11 w-full rounded-full bg-navy-950 text-sm font-medium text-white transition-colors duration-150 hover:bg-navy-700">Save suggestion</button>
          </div>
        </section>
        <section className="rounded-2xl border border-white bg-white">
          <div className="flex flex-wrap items-center gap-2 border-b border-navy-950/[0.08] px-5 py-4">
            <h2 className="mr-auto text-sm font-medium text-navy-950">Saved <span className="ml-1 font-mono text-xs text-slate-500">{list.length}</span></h2>
            <button type="button" className={btn} disabled={!list.length} onClick={async () => { setCopied(await copyText(asText(list))); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={15} strokeWidth={1.5} /> : <Copy size={15} strokeWidth={1.5} />} Copy all</button>
            <button type="button" className={btn} disabled={!list.length} onClick={() => downloadExcel('fpro-suggestions', [{ name: 'Suggestions', rows: [['Date', 'Kind', 'Tool', 'Priority', 'Title', 'Details', 'From'], ...list.map((s) => [s.date, s.type, toolName(s.tool), s.priority, s.title, s.text, s.name])] }])}><FileSpreadsheet size={15} strokeWidth={1.5} /> Excel</button>
            <button type="button" className={btn} disabled={!list.length} onClick={mail}><Mail size={15} strokeWidth={1.5} /> Email</button>
          </div>
          {list.length === 0 ? <p className="px-5 py-10 text-center text-sm text-slate-500">No suggestions yet.</p> : (
            <ul className="divide-y divide-navy-950/[0.06]">
              {list.map((s) => (
                <li key={s.id} className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-navy-950">{s.title || '(no title)'}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">{s.date} · {s.type} · {toolName(s.tool)} · <span className={s.priority === PRI[2] ? 'text-[#b3261e]' : ''}>{s.priority}</span></div>
                      {s.text && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{s.text}</p>}
                    </div>
                    <button type="button" aria-label="Delete suggestion" onClick={() => { if (window.confirm('Delete this suggestion?')) setList(list.filter((x) => x.id !== s.id)); }} className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-[#b3261e]"><Trash2 size={14} strokeWidth={1.5} /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-navy-950/[0.08] px-5 py-3 text-xs text-slate-500">Email opens your own mail app with the suggestions filled in and no address set; you choose who receives it. Nothing is sent automatically.</p>
        </section>
      </div>
    </Reveal>
  );
}
