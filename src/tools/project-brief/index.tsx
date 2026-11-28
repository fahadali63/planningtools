import { ToolPage } from '../../components/ToolPage';
import { SelectField, TextField } from '../../components/InputField';
import { ExportBar } from '../../components/ExportBar';
import { usePersisted } from '../../lib/storage';
import { TOOLS } from '../../data/tools';
import { Link } from 'react-router-dom';

const THEMES: Record<string, { q: string[]; data: string[]; tools: string[]; outputs: string[] }> = {
  housing: { q: ['How much housing will the area need by the horizon year?', 'Which housing types meet demand at affordable cost?', 'Where can new housing go without building on flood-prone land?'], data: ['Census 2017 and 2023 population', 'Household survey (size, income, tenure)', 'Land prices and rents', 'Existing schemes and their status'], tools: ['population', 'housing-demand', 'affordability', 'housing-typology', 'low-cost-housing', 'scheme-status'], outputs: ['Housing need by type and income', 'Site suitability map', 'Affordable housing proposal with costs'] },
  transport: { q: ['Where are the worst congestion and crash points?', 'Does the junction need a signal or redesign?', 'How well does public transport cover the area?'], data: ['Classified traffic counts', 'Junction turning counts', 'Crash records', 'Stop locations and routes'], tools: ['traffic-count', 'road-capacity', 'signal-timing', 'road-safety', 'transit-coverage', 'corridor-sim'], outputs: ['LOS and v/c map', 'Junction improvement plan', 'Safety hotspot list'] },
  regeneration: { q: ['Which blocks are most in need of renewal?', 'How can heritage buildings be reused?', 'What services are missing?'], data: ['Building condition survey', 'Heritage inventory', 'Land values', 'Service coverage'], tools: ['regeneration-index', 'heritage', 'adaptive-reuse', 'walkability', 'informal-upgrading'], outputs: ['Priority area map', 'Reuse options', 'Phased action plan'] },
  climate: { q: ['Where are the hottest and least green areas?', 'Which areas flood and how deep?', 'How many trees and how much green space are needed?'], data: ['Landsat images (NDVI, LST)', 'Ground levels / DEM', 'Rainfall record', 'Park inventory'], tools: ['heat-green', 'flood-inundation', 'rain-frequency', 'tree-cooling', 'green-infra'], outputs: ['Heat and green maps', 'Flood extent at design levels', 'Green infrastructure plan'] },
  scheme: { q: ['Is the site suitable and legal for a housing scheme?', 'What layout meets the land use rules?', 'Is the scheme financially feasible?'], data: ['Site boundary (KML)', 'Revenue record (khasra)', 'Rules (land use %, roads)', 'Costs and prices'], tools: ['site-data-pack', 'site-verification', 'scheme-landuse', 'plot-subdivision', 'feasibility', 'noc-tracker'], outputs: ['Layout with area statement', 'Compliance check', 'Feasibility report'] },
};

export default function ProjectBrief() {
  const [s, set, reset] = usePersisted('project-brief', { theme: 'housing', place: 'Gujranwala', scale: 'City', time: '16 weeks', who: '' });
  const t = THEMES[s.theme];
  const toolName = (id: string) => TOOLS.find((x) => x.id === id);
  const title = `${s.theme === 'scheme' ? 'Housing scheme' : s.theme[0].toUpperCase() + s.theme.slice(1)} study of ${s.place}`;
  const text = () => [title, `Scale: ${s.scale} · Duration: ${s.time}${s.who ? ' · For: ' + s.who : ''}`, '', 'Research questions', ...t.q.map((q, i) => `${i + 1}. ${q.replace('the area', s.place)}`), '', 'Data to collect', ...t.data.map((d) => `- ${d}`), '', 'FPro tools to use', ...t.tools.map((id) => `- ${toolName(id)?.name ?? id}`), '', 'Expected outputs', ...t.outputs.map((o) => `- ${o}`)].join('\n');
  const H = ({ children }: { children: React.ReactNode }) => <div className="mb-2 mt-5 text-sm font-medium text-navy-950 first:mt-0">{children}</div>;
  return (
    <ToolPage id="project-brief" onReset={reset}
      intro="Turn a topic into a project brief: research questions, the data to collect, the FPro tools that do the analysis and the outputs to deliver. A starting point for a studio project, thesis or consultancy proposal."
      inputs={<>
        <SelectField label="Theme" value={s.theme} onChange={(v) => set({ ...s, theme: v })} options={[{ value: 'housing', label: 'Housing' }, { value: 'transport', label: 'Transport' }, { value: 'regeneration', label: 'Regeneration and heritage' }, { value: 'climate', label: 'Climate and hazards' }, { value: 'scheme', label: 'Housing scheme design' }]} />
        <TextField label="Place" value={s.place} onChange={(v) => set({ ...s, place: v })} />
        <SelectField label="Scale" value={s.scale} onChange={(v) => set({ ...s, scale: v })} options={['Neighbourhood', 'Town', 'City', 'District', 'Site'].map((x) => ({ value: x, label: x }))} />
        <TextField label="Duration" value={s.time} onChange={(v) => set({ ...s, time: v })} />
        <TextField label="For (course, client)" value={s.who} onChange={(v) => set({ ...s, who: v })} />
      </>}
      result={<section className="rounded-2xl border border-navy-950/[0.08] bg-white">
        <div className="flex items-center border-b border-navy-950/[0.08] px-5 py-4"><h2 className="font-display text-xl text-navy-950">{title}</h2><div className="ml-auto"><ExportBar fileName="fpro-brief" getText={text} getSheets={() => [{ name: 'Brief', rows: text().split('\n').map((l) => [l]) }]} /></div></div>
        <div className="px-5 py-4 text-sm leading-6 text-slate-600">
          <div className="font-mono text-xs text-slate-500">{s.scale} · {s.time}{s.who ? ` · ${s.who}` : ''}</div>
          <H>Research questions</H><ol className="list-decimal space-y-1 pl-5">{t.q.map((q) => <li key={q}>{q.replace('the area', s.place)}</li>)}</ol>
          <H>Data to collect</H><ul className="list-disc space-y-1 pl-5">{t.data.map((d) => <li key={d}>{d}</li>)}</ul>
          <H>FPro tools to use</H><ul className="space-y-1">{t.tools.map((id) => { const tl = toolName(id); return tl ? <li key={id}><Link to={`/tools/${id}`} className="text-navy-950 underline decoration-navy-950/20 underline-offset-4 hover:decoration-gold-500">{tl.name}</Link> <span className="text-slate-500">· {tl.short}</span></li> : null; })}</ul>
          <H>Expected outputs</H><ul className="list-disc space-y-1 pl-5">{t.outputs.map((o) => <li key={o}>{o}</li>)}</ul>
        </div>
      </section>}
    />
  );
}
