// One search for everything (Ctrl/Cmd + K, or /): type a task in English or Roman Urdu, or drop a file.
import { Command } from 'cmdk';
import { AnimatePresence, motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, CornerDownLeft, FileUp, Languages, MessageSquarePlus, Search as SearchIcon, WandSparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { STAGES, TOOLS, stageById, toolById, type ToolDef } from '../data/tools';
import { useSettings } from '../store/settings';
import { useSearch } from '../store/search';
import { searchTools, semanticTools, blend, understand, type ToolHit } from '../lib/smartSearch';
import { parseQuery, searchRules } from '../calc/search';
import { RULES } from '../data/library';
import { readGeoFile } from './FileDrop';
import { detectFile, extOf, WORKS_WITH, type FileResult } from '../lib/fileIntent';
import { handFile, leaveFile } from '../lib/handoff';
import { readJson, writeJson } from '../lib/storage';
import { openTool } from './ToolLink';
import { Keycap, MOD, Pill, refText } from './ui';

const T = {
  en: { h: 'Which tool do you need?', p: 'Type a task, a rule or a tool name, in English or Roman Urdu. Or drop a file here.', ph: 'Which tool do you need? Type, or drop a file', recent: 'Recent', stage: 'Or pick a stage', got: 'Understood', best: 'Best match', also: 'Also matches', rules: 'From the rules library', none: 'No tool matches', near: 'Try one of these words, or tell us what you need.', move: 'move', open: 'open', close: 'close', fbest: 'Best for this file', falso: 'Also opens it', start: 'Start here' },
  ur: { h: 'Konsa tool chahiye?', p: 'Kaam, qanoon ya tool ka naam likhein, Roman Urdu ya English mein. Ya file yahan chhor dein.', ph: 'Konsa tool chahiye? Likhein, ya file chhorein', recent: 'Pichle tools', stage: 'Ya marhala chunein', got: 'Samajh aya', best: 'Sab se behtar', also: 'Yeh bhi milte hain', rules: 'Rules library se', none: 'Koi tool nahi mila', near: 'Doosre alfaaz likhein, ya humein batayein kya chahiye.', move: 'upar neeche', open: 'kholein', close: 'band karein', fbest: 'Is file ke liye behtar', falso: 'Yeh bhi khol sakte hain', start: 'Yahan se shuru karein' },
};
const HEAD = '[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-2 [&_[cmdk-group-heading]]:pt-4 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.09em] [&_[cmdk-group-heading]]:text-slate-500';
const EXAMPLES = ['setback 10 marla', 'sarak ki chorai', 'population 2040', 'naksha area', 'parking'];

function ToolRow({ tool, note, onSelect, value }: { tool: ToolDef; note?: string; onSelect: () => void; value: string }) {
  return (
    <Command.Item value={value} onSelect={onSelect} className="group flex min-h-[62px] cursor-pointer items-center gap-3.5 rounded-[18px] px-3 py-2 aria-selected:bg-slate-100">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-navy-950 group-aria-selected:border-transparent group-aria-selected:bg-navy-950 group-aria-selected:text-white"><tool.icon size={19} strokeWidth={1.75} /></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold leading-5">{tool.name}</span><span className="block truncate text-[13px] leading-5 text-slate-600">{note ?? tool.short}</span></span>
      <span className="hidden shrink-0 text-xs text-slate-500 sm:block">{stageById(tool.stage).title}</span>
      <span className="hidden h-7 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold group-aria-selected:inline-flex">Open <CornerDownLeft size={13} strokeWidth={2} /></span>
    </Command.Item>
  );
}

function Panel() {
  const nav = useNavigate();
  const { q: q0, file, hide, show } = useSearch();
  const { recent, marlaSqft, searchLang } = useSettings();
  const t = T[searchLang];
  const [q, setQ] = useState(q0);
  const query = q.trim();
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => { document.body.style.overflow = 'hidden'; const o = opener.current; return () => { document.body.style.overflow = ''; o?.focus?.(); }; }, []);

  // ---- the dropped file
  const [found, setFound] = useState<(FileResult & { bytes?: Uint8Array }) | null>(null);
  useEffect(() => {
    let live = true; setFound(null);
    if (file) file.arrayBuffer().then((b) => {
      const bytes = new Uint8Array(b), text = /\.(kml|geojson|json|csv|dxf)$/i.test(file.name) ? new TextDecoder().decode(bytes) : '';
      const r = detectFile(file.name, text, () => readGeoFile(file.name, text, bytes));
      if (live) setFound({ ...r, bytes });
    }).catch(() => { if (live) setFound({ ok: false, ext: '', reason: 'This file could not be read.' }); });
    return () => { live = false; };
  }, [file]);

  // ---- words
  const kw = useMemo(() => (query ? searchTools(query, 14) : []), [query]);
  const [sem, setSem] = useState<ToolHit[] | null>(null);
  useEffect(() => {
    let live = true;
    if (query.length < 3) { setSem(null); return; }
    const h = setTimeout(() => { semanticTools(query, 14).then((r) => { if (live) setSem(r); }); }, 180);
    return () => { live = false; clearTimeout(h); };
  }, [query]);
  const hits = query ? blend(kw, sem, 6) : [];
  const marla = query ? parseQuery(query).plotMarla : null;
  const notes = query ? [...understand(query).notes.slice(0, 3), ...(marla ? [`${marla} marla → ${(marla * marlaSqft).toLocaleString('en')} sq ft`] : [])] : [];
  const rules = useMemo(() => (query.length > 2 ? searchRules(RULES, query, 3).hits : []), [query]);

  const go = (path: string) => { hide(); nav(path); };
  const open = async (tool: ToolDef) => {
    if (file && found?.ok) {
      if (tool.href?.endsWith('/')) await leaveFile(file); else handFile({ name: file.name, bytes: found.bytes! });
    } else if (tool.id === 'building-envelope' && marla) {
      writeJson('fpro:inputs:building-envelope', { ...readJson<object>('fpro:inputs:building-envelope', {}), size: String(marla), unit: 'marla' });
    }
    hide(); openTool(nav, tool);
  };
  const suggest = () => { hide(); nav(`/suggestions?title=${encodeURIComponent(file ? `Open .${extOf(file.name)} files` : query)}`); };
  const fileTools = found?.ok ? [found.intent.best, ...found.intent.also].map(toolById).filter((x): x is ToolDef => !!x) : [];
  const recents = recent.map(toolById).filter((x): x is ToolDef => !!x).slice(0, 3);
  const first = recents.length ? recents : ['building-envelope', 'gis-converter', 'population'].map(toolById).filter((x): x is ToolDef => !!x);

  const field = (
    <div className={`flex h-[60px] items-center gap-3 rounded-full bg-white pl-5 pr-1.5 ${file ? 'shadow-[0_8px_24px_-4px_rgba(15,15,18,0.12)] ring-1 ring-slate-200' : 'ring-2 ring-coral'}`}>
      <SearchIcon size={20} strokeWidth={1.75} className="shrink-0" />
      <Command.Input autoFocus value={q} onValueChange={(v) => { setQ(v); if (file && v) show({ q: v }); }} placeholder={file ? 'Or search for something else' : t.ph} className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-500 sm:text-[17px]" />
      <span className="hidden gap-1 sm:flex"><Keycap>{MOD}</Keycap><Keycap>K</Keycap></span>
      {q && <button type="button" onClick={() => setQ('')} aria-label="Clear" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 hover:bg-slate-200"><X size={14} strokeWidth={2} /></button>}
      <button type="button" aria-label="Open the selected result" onClick={() => box.current?.querySelector('[cmdk-item][aria-selected=true]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))} className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-[#fff] ${file ? 'bg-ink' : 'bg-coral hover:bg-coral-press'}`}><ArrowRight size={20} strokeWidth={2} /></button>
    </div>
  );

  return (
    <motion.div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-[#000]/50 sm:items-start sm:p-4 sm:pt-[8vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onMouseDown={hide}>
      <motion.div ref={box} role="dialog" aria-modal aria-label="Search" onMouseDown={(e) => e.stopPropagation()}
        initial={{ y: 16, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: 8, opacity: 0 }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[760px] rounded-t-[28px] bg-white text-navy-950 shadow-[0_24px_64px_-16px_rgba(15,15,18,0.4)] sm:rounded-[32px]">
        <Command label="Search tools and rules" loop shouldFilter={false} className="flex max-h-[92dvh] flex-col p-4 sm:max-h-[84vh] sm:p-6">
          <span className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />
          {!query && !file && <div className="mb-4 px-2"><h2 className="text-[26px] font-bold leading-8 tracking-[-0.02em]">{t.h}</h2><p className="mt-1 text-[15px] leading-6 text-slate-600">{t.p}</p></div>}
          {!file && field}
          {file && (
            <div className="flex items-center gap-3 rounded-[20px] border border-slate-200 p-2.5">
              <span className="grid h-11 min-w-11 place-items-center rounded-xl bg-coral-soft px-1.5 text-xs font-bold text-coral-text">.{(file.name.split('.').pop() ?? '').toUpperCase().slice(0, 7)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{file.name}</span><span className="block truncate text-[13px] text-slate-600">{!found ? 'Reading the file…' : found.ok ? found.intent.detail : `${(file.size / 1024).toLocaleString('en', { maximumFractionDigits: 0 })} KB`}</span></span>
              {found?.ok && <span className="grid h-7 w-7 place-items-center rounded-full bg-good-soft text-good"><Check size={15} strokeWidth={2.25} /></span>}
              <button type="button" onClick={() => show()} aria-label="Remove this file" className="grid h-9 w-9 place-items-center rounded-full hover:bg-slate-100"><X size={16} strokeWidth={1.75} /></button>
            </div>
          )}
          {notes.length > 0 && !file && (
            <div className="mt-3 flex flex-wrap items-center gap-2 px-1 text-[13px]"><span className="flex items-center gap-2 text-slate-600"><WandSparkles size={15} strokeWidth={1.75} className="text-coral-text" />{t.got}</span>{notes.map((n) => <span key={n} className="flex h-8 items-center rounded-full border border-slate-200 px-3 font-semibold">{n}</span>)}</div>
          )}
          {found?.ok && <div className="mt-4 px-2"><h2 className="text-xl font-bold leading-7 tracking-[-0.015em]">{found.intent.title}</h2><p className="text-[13px] leading-5 text-slate-600">Pick one and it opens with the file already loaded.</p></div>}

          <Command.List className="scroll-quiet -mx-1 min-h-0 flex-1 overflow-y-auto px-1">
            {found?.ok && <>
              <Command.Group heading={t.fbest} className={HEAD}><ToolRow value="f0" tool={fileTools[0]} onSelect={() => open(fileTools[0])} /></Command.Group>
              {fileTools.length > 1 && <Command.Group heading={t.falso} className={HEAD}>{fileTools.slice(1).map((x) => <ToolRow key={x.id} value={`f-${x.id}`} tool={x} onSelect={() => open(x)} />)}</Command.Group>}
            </>}
            {found && !found.ok && (
              <div className="px-2 py-5">
                <h2 className="text-xl font-bold leading-7">This file can't be opened here</h2>
                <p className="mt-1 text-[15px] leading-6 text-slate-600">{found.reason}</p>
                <p className="eyebrow mt-5 text-slate-500">Works with</p>
                <p className="mt-2 flex flex-wrap gap-2">{WORKS_WITH.map((w) => <span key={w} className="flex h-8 items-center rounded-full border border-slate-200 px-3 text-[13px] font-semibold">{w}</span>)}</p>
                <div className="mt-5"><Pill kind="secondary" small icon={MessageSquarePlus} onClick={suggest}>Ask for this file type</Pill></div>
              </div>
            )}
            {!file && query && hits.length > 0 && <>
              <Command.Group heading={t.best} className={HEAD}><ToolRow value={`b-${hits[0].tool.id}`} tool={hits[0].tool} note={hits[0].tool.id === 'building-envelope' && marla ? `Opens with a ${marla} marla plot filled in` : undefined} onSelect={() => open(hits[0].tool)} /></Command.Group>
              {hits.length > 1 && <Command.Group heading={t.also} className={HEAD}>{hits.slice(1).map((h) => <ToolRow key={h.tool.id} value={`b-${h.tool.id}`} tool={h.tool} onSelect={() => open(h.tool)} />)}</Command.Group>}
            </>}
            {!file && query && hits.length === 0 && (
              <div className="px-2 pt-6"><h2 className="text-xl font-bold leading-7">{t.none}</h2><p className="mt-1 text-[15px] text-slate-600">{t.near}</p>
                <div className="mt-4 flex flex-wrap gap-2">{EXAMPLES.map((e) => <button key={e} type="button" onClick={() => setQ(e)} className="h-9 rounded-full border border-slate-200 px-3.5 text-[13px] font-semibold hover:border-navy-950/40">{e}</button>)}</div>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-slate-100 p-4"><p className="text-[15px] font-semibold">Need this tool? Tell us about it.</p><Pill small kind="accent" arrow onClick={suggest}>Suggest “{query.slice(0, 24)}”</Pill></div></div>
            )}
            {!file && rules.length > 0 && (
              <Command.Group heading={t.rules} className={HEAD}>
                {rules.map((h) => (
                  <Command.Item key={h.rule.id} value={`r-${h.rule.id}`} onSelect={() => go(`/library?q=${encodeURIComponent(h.rule.id)}`)} className="flex min-h-[58px] cursor-pointer items-center gap-3.5 rounded-[18px] px-3 py-2 aria-selected:bg-slate-100">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-coral-soft text-coral-text"><BookOpen size={18} strokeWidth={1.75} /></span>
                    <span className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold leading-5">{h.rule.plain_english}</span><span className="ref ref-tag hidden sm:inline-flex">{refText(h.rule)}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {!file && !query && <>
              <Command.Group heading={recents.length ? t.recent : t.start} className={HEAD}>{first.map((x) => <ToolRow key={x.id} value={`h-${x.id}`} tool={x} onSelect={() => open(x)} />)}</Command.Group>
              <p className="eyebrow px-2 pb-2 pt-4 text-slate-500">{t.stage}</p>
              <div className="flex flex-wrap gap-2 px-1 pb-2">{STAGES.map((s) => <button key={s.id} type="button" onClick={() => go(`/tools#${s.id}`)} className="h-9 rounded-full border border-slate-200 px-3.5 text-[13px] font-semibold hover:border-navy-950/40">{s.title}</button>)}</div>
            </>}
          </Command.List>
          {file && <div className="mt-3 shrink-0">{field}</div>}
          <div className="mt-3 hidden shrink-0 items-center gap-4 px-1 text-[13px] text-slate-600 sm:flex">
            <span className="flex items-center gap-2"><Keycap>↑ ↓</Keycap>{t.move}</span><span className="flex items-center gap-2"><Keycap>Enter</Keycap>{t.open}</span><span className="flex items-center gap-2"><Keycap>Esc</Keycap>{t.close}</span>
            <span className="ml-auto flex items-center gap-2 text-xs text-slate-500"><Languages size={15} strokeWidth={1.75} />English · Roman Urdu · on this device</span>
          </div>
        </Command>
      </motion.div>
    </motion.div>
  );
}

/** Keyboard shortcuts, the drop-anywhere overlay and the search window. Used once, in App. */
export function SearchHost() {
  const { open, show, hide, file } = useSearch();
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    const typing = (e: KeyboardEvent) => { const x = e.target as HTMLElement; return x.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(x.tagName); };
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (useSearch.getState().open) hide(); else show(); }
      else if (e.key === '/' && !typing(e)) { e.preventDefault(); show(); }
      else if (e.key === 'Escape') hide();
    };
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const over = (e: DragEvent) => { if (!files(e)) return; e.preventDefault(); setDrag(!(e.target as HTMLElement).closest?.('[data-drop]')); };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDrag(false); };
    const drop = (e: DragEvent) => { setDrag(false); if (!files(e) || (e.target as HTMLElement).closest?.('[data-drop]')) return; e.preventDefault(); const f = e.dataTransfer!.files[0]; if (f) show({ file: f }); };
    window.addEventListener('keydown', key); window.addEventListener('dragover', over); window.addEventListener('dragleave', leave); window.addEventListener('drop', drop);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop); };
  }, [show, hide]);
  return (
    <>
      <AnimatePresence>{open && <Panel key={file ? `f${file.name}${file.lastModified}` : 'q'} />}</AnimatePresence>
      <AnimatePresence>
        {drag && (
          <motion.div className="pointer-events-none fixed inset-0 z-[60] grid place-items-center bg-[#0f0f11]/85 p-6 text-[#fff]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <div className="grid h-full w-full place-items-center rounded-[32px] border-2 border-dashed border-coral">
              <div className="text-center"><span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-coral"><FileUp size={32} strokeWidth={1.75} /></span><p className="h-l mt-6">Drop to find the right tool</p><p className="mt-3 text-[17px] text-[#ffffffa8]">{WORKS_WITH.join(' · ')}</p></div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
