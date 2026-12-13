import { makeRegister } from '../../components/makeRegister';

const quad = (i: string, p: string) => (p === 'High' && i === 'High' ? 'Manage closely' : p === 'High' ? 'Keep satisfied' : i === 'High' ? 'Keep informed' : 'Monitor');
const HINT: Record<string, string> = { 'Manage closely': 'high influence, high interest', 'Keep satisfied': 'high influence, low interest', 'Keep informed': 'low influence, high interest', Monitor: 'low influence, low interest' };

export default makeRegister({
  id: 'stakeholders',
  title: 'Stakeholders and meetings',
  intro: 'List stakeholders with their interest and influence, and log meetings and action points. Each stakeholder is placed on the power-interest grid so you know how to engage them.',
  columns: [
    { key: 'name', label: 'Stakeholder / organisation', width: 200 },
    { key: 'group', label: 'Group', type: 'select', options: ['Government', 'Community', 'Landowner', 'Private sector', 'NGO / academia', 'Other'] },
    { key: 'interest', label: 'Interest', type: 'select', options: ['High', 'Low'] },
    { key: 'power', label: 'Influence', type: 'select', options: ['High', 'Low'] },
    { key: 'met', label: 'Last meeting', type: 'date' },
    { key: 'actions', label: 'Action points', type: 'long' },
  ],
  initial: [{ name: '', group: 'Government', interest: 'High', power: 'High', met: '', actions: '' }],
  derived: [{ label: 'Engagement', value: (r) => quad(r.interest, r.power) }],
  summary: (rows) => (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-navy-950/[0.08] bg-navy-950/[0.08]">
      {['Keep satisfied', 'Manage closely', 'Monitor', 'Keep informed'].map((k) => (
        <div key={k} className={`min-h-28 p-4 ${k === 'Manage closely' ? 'bg-slate-200' : 'bg-white'}`}>
          <div className="text-sm font-medium text-navy-950">{k}</div>
          <div className="mt-0.5 font-mono text-[11px] text-slate-500">{HINT[k]}</div>
          <div className="mt-2 text-sm text-slate-600">{rows.filter((r) => quad(r.interest, r.power) === k).map((r) => r.name || '(unnamed)').join(', ') || '-'}</div>
        </div>
      ))}
    </div>
  ),
  notes: ['Power-interest grid after Mendelow (1991). Standard method.'],
});
