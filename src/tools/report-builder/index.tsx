import { ChevronDown, ChevronUp, Download, Plus, Trash2, Printer } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { SelectField, TextField } from '../../components/InputField';
import { download } from '../../components/FileDrop';
import { usePersisted } from '../../lib/storage';
import { useState } from 'react';
import { readClips, writeClips, type Clip } from '../../lib/report';
import { Pill } from '../../components/ui';

interface Sec { h: string; body: string }
const s = (h: string, hint = '') => ({ h, body: hint });
const TEMPLATES: Record<string, { label: string; secs: Sec[] }> = {
  feasibility: { label: 'Feasibility report (scheme / project)', secs: [
    s('Executive summary', 'Project, site, proposal, key numbers, recommendation.'), s('Introduction and objectives'), s('Site and location', 'Paste figures from Site Data Pack.'), s('Legal and regulatory framework', 'Rules that apply, with clause references from FPro results.'),
    s('Existing situation', 'Land use, access, utilities, constraints.'), s('Market and demand', 'Housing demand, absorption, prices.'), s('Proposed land use and layout', 'Area statement (Housing Scheme Land Use / DXF Area).'),
    s('Infrastructure and services', 'Water, sewer, drainage, power, roads.'), s('Cost estimate', 'BOQ abstract / Construction Cost.'), s('Financial analysis', 'Cash flow, NPV, IRR, payback, sensitivity.'),
    s('Environmental and social screening'), s('Risks and mitigation'), s('Conclusions and recommendations'), s('Annexes'),
  ] },
  masterplan: { label: 'Master plan (inception to final)', secs: [
    s('Inception', 'Approach, methodology, work plan.'), s('Stakeholder consultation and vision'), s('Base mapping and data'), s('Land use survey'), s('Existing situation analysis'),
    s('Population and economy projections'), s('Draft master plan', 'Land use, transport, infrastructure, environment.'), s('Regulatory framework', 'Zoning and building regulations.'), s('Feasibility of priority projects'), s('Implementation and phasing'), s('Monitoring and review'),
  ] },
  thesis: { label: 'Student thesis / FYP report', secs: [
    s('Abstract'), s('Introduction', 'Background, problem statement, objectives, research questions, scope.'), s('Literature review'), s('Study area profile'), s('Methodology', 'Data, sampling (Sample Size Calculator), tools, analysis.'),
    s('Data analysis and findings', 'Survey Analyzer results, maps, tables.'), s('Proposals'), s('Conclusions and recommendations'), s('References'), s('Annexes (questionnaire, maps)'),
  ] },
  luc: { label: 'Land use classification report', secs: [
    s('Introduction and legal basis', 'Land use rules and the local government act.'), s('Study area and urban settlements'), s('Land use classes and colour coding'), s('Methodology', 'Base map, field survey, vetting.'),
    s('Urban blocks and predominant uses'), s('Approved, under-process and illegal schemes'), s('Notified areas and constraints'), s('Vetting record', 'From Site & LUC Verification.'), s('Maps and annexes'),
  ] },
};

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default function ReportBuilder() {
  const [st, set, reset] = usePersisted('report-builder', { template: 'feasibility', title: 'Feasibility Report', subtitle: '', author: '', org: '', date: new Date().toISOString().slice(0, 10), secs: TEMPLATES.feasibility.secs });
  const upd = (i: number, p: Partial<Sec>) => set({ ...st, secs: st.secs.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const move = (i: number, d: number) => { const a = [...st.secs]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; set({ ...st, secs: a }); };
  const words = st.secs.reduce((a, x) => a + (x.body.trim() ? x.body.trim().split(/\s+/).length : 0), 0);
  const md = () => [`# ${st.title}`, ...(st.subtitle ? [`_${st.subtitle}_`] : []), `${st.author}${st.org ? ', ' + st.org : ''} · ${st.date}`, '', '## Contents', ...st.secs.map((x, i) => `${i + 1}. ${x.h}`), '', ...st.secs.flatMap((x, i) => [`## ${i + 1}. ${x.h}`, '', x.body, ''])].join('\n');
  const doc = () => `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(st.title)}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5}h1{font-size:24pt;margin-bottom:4pt}h2{font-size:14pt;margin-top:18pt;border-bottom:1px solid #999}p{margin:6pt 0}.meta{color:#555}</style></head><body>
<h1>${esc(st.title)}</h1>${st.subtitle ? `<p class="meta"><i>${esc(st.subtitle)}</i></p>` : ''}<p class="meta">${esc(st.author)}${st.org ? ', ' + esc(st.org) : ''} · ${esc(st.date)}</p>
<h2>Contents</h2><ol>${st.secs.map((x) => `<li>${esc(x.h)}</li>`).join('')}</ol>
${st.secs.map((x, i) => `<h2>${i + 1}. ${esc(x.h)}</h2>${x.body.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}`).join('\n')}
<p class="meta" style="margin-top:24pt">Advisory. Planning-level estimate. Confirm with the relevant authority.</p></body></html>`;
  const [clips, setClips] = useState<Clip[]>(readClips);
  const [into, setInto] = useState<Record<string, string>>({});
  const drop = (id: string) => { const c = clips.filter((x) => x.id !== id); setClips(c); writeClips(c); };
  const insert = (c: Clip) => { const i = Number(into[c.id] ?? 0); const b = st.secs[i]?.body.trim(); upd(i, { body: b ? `${b}\n\n${c.text}` : c.text }); drop(c.id); };
  const btn = 'inline-flex h-9 items-center gap-1.5 rounded-full border border-navy-950/[0.1] bg-white px-3 text-sm hover:bg-slate-100';
  return (
    <ToolPage id="report-builder" onReset={reset}
      intro="Write a planning report in a standard structure: pick a template (feasibility, master plan, thesis, LUC), fill each section, paste results copied from other FPro tools, reorder sections, then download a Word-compatible document or Markdown. The feasibility template follows the structure of the feasibility sample in your project files; the master plan template follows the deliverables in the Quetta RFP."
      inputs={<>
        <SelectField label="Template" value={st.template} onChange={(v) => set({ ...st, template: v, secs: TEMPLATES[v].secs })} options={Object.entries(TEMPLATES).map(([k, t]) => ({ value: k, label: t.label }))} help="Changing the template replaces the sections" />
        <TextField label="Title" value={st.title} onChange={(v) => set({ ...st, title: v })} />
        <TextField label="Subtitle / project" value={st.subtitle} onChange={(v) => set({ ...st, subtitle: v })} />
        <TextField label="Author" value={st.author} onChange={(v) => set({ ...st, author: v })} />
        <TextField label="Organisation / client" value={st.org} onChange={(v) => set({ ...st, org: v })} />
        <TextField label="Date" value={st.date} onChange={(v) => set({ ...st, date: v })} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => download(`${st.title || 'report'}.doc`, doc(), 'application/msword')}><Download size={15} strokeWidth={1.5} /> Word (.doc)</button>
          <button type="button" className={btn} onClick={() => download(`${st.title || 'report'}.md`, md(), 'text/markdown')}><Download size={15} strokeWidth={1.5} /> Markdown</button>
          <button type="button" className={btn} onClick={() => window.print()}><Printer size={15} strokeWidth={1.5} /> Print</button>
        </div>
        <p className="font-mono text-xs text-slate-500">{st.secs.length} sections · {words} words</p>
      </>}
      result={<div className="space-y-3">
        {clips.length > 0 && (
          <section className="no-print rounded-[28px] bg-slate-100 p-5 sm:p-6">
            <p className="eyebrow text-coral-text">From your tools</p><h2 className="head-3 mb-4 mt-1.5">Results waiting to go in</h2>
            <ul className="space-y-2">{clips.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-[18px] bg-white p-3">
                <span className="mr-auto min-w-0"><span className="block text-[15px] font-semibold">{c.title}</span><span className="font-mono text-xs text-slate-600">{c.date}</span></span>
                <select aria-label={`Section for ${c.title}`} value={into[c.id] ?? '0'} onChange={(e) => setInto({ ...into, [c.id]: e.target.value })} className="h-10 max-w-[220px] rounded-full bg-slate-100 px-3 text-sm">{st.secs.map((x, i) => <option key={i} value={i}>{i + 1}. {x.h}</option>)}</select>
                <Pill small onClick={() => insert(c)} disabled={!st.secs.length}>Insert</Pill>
                <button type="button" aria-label={`Remove ${c.title}`} onClick={() => drop(c.id)} className="grid h-10 w-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-bad"><Trash2 size={16} strokeWidth={1.75} /></button>
              </li>))}</ul>
          </section>
        )}
        {st.secs.map((x, i) => (
          <section key={i} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="w-6 font-mono text-xs text-slate-400">{i + 1}</span>
              <input aria-label="Section heading" value={x.h} onChange={(e) => upd(i, { h: e.target.value })} className="h-9 min-w-0 flex-1 rounded-md border border-transparent px-2 font-medium text-navy-950 hover:border-navy-950/[0.1] focus:border-navy-950/30" />
              <button type="button" aria-label="Move up" onClick={() => move(i, -1)} className="grid h-8 w-8 place-items-center text-slate-400 hover:text-navy-950"><ChevronUp size={15} strokeWidth={1.5} /></button>
              <button type="button" aria-label="Move down" onClick={() => move(i, 1)} className="grid h-8 w-8 place-items-center text-slate-400 hover:text-navy-950"><ChevronDown size={15} strokeWidth={1.5} /></button>
              <button type="button" aria-label="Remove section" onClick={() => set({ ...st, secs: st.secs.filter((_, j) => j !== i) })} className="grid h-8 w-8 place-items-center text-slate-400 hover:text-bad"><Trash2 size={14} strokeWidth={1.5} /></button>
            </div>
            <textarea aria-label={`${x.h} text`} value={x.body} onChange={(e) => upd(i, { body: e.target.value })} rows={4} className="w-full rounded-lg border border-navy-950/[0.12] px-3 py-2 text-sm leading-6" />
          </section>
        ))}
        <button type="button" onClick={() => set({ ...st, secs: [...st.secs, { h: 'New section', body: '' }] })} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm hover:bg-slate-100"><Plus size={15} strokeWidth={1.5} /> Add section</button>
      </div>}
    />
  );
}
