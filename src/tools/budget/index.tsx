import { makeRegister } from '../../components/makeRegister';
import { fmtRs } from '../../lib/format';

const n = (v: string) => Number(v) || 0;
export default makeRegister({
  id: 'budget',
  title: 'Budget heads',
  intro: 'Track a project budget by head: what was approved, what is committed and what is spent. Balances and the share used are worked out for you.',
  columns: [
    { key: 'head', label: 'Budget head', width: 200 },
    { key: 'budget', label: 'Approved (Rs)', type: 'number', sum: true },
    { key: 'committed', label: 'Committed (Rs)', type: 'number', sum: true },
    { key: 'spent', label: 'Spent (Rs)', type: 'number', sum: true },
    { key: 'note', label: 'Note' },
  ],
  initial: [
    { head: 'Staff and consultants', budget: '', committed: '', spent: '', note: '' },
    { head: 'Surveys and base mapping', budget: '', committed: '', spent: '', note: '' },
    { head: 'Stakeholder workshops', budget: '', committed: '', spent: '', note: '' },
    { head: 'Printing and reports', budget: '', committed: '', spent: '', note: '' },
  ],
  derived: [
    { label: 'Balance', value: (r) => fmtRs(n(r.budget) - n(r.committed) - n(r.spent)), tone: (r) => (n(r.budget) - n(r.committed) - n(r.spent) < 0 ? 'bad' : undefined) },
    { label: 'Used', value: (r) => (n(r.budget) ? `${(((n(r.committed) + n(r.spent)) / n(r.budget)) * 100).toFixed(0)}%` : '-'), tone: (r) => (n(r.budget) && (n(r.committed) + n(r.spent)) / n(r.budget) > 0.9 ? 'bad' : undefined) },
  ],
  notes: ['Balance = approved - committed - spent. Used = (committed + spent) / approved. Heads above 90% used show in red.'],
});
