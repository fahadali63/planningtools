import { makeRegister } from '../../components/makeRegister';

export default makeRegister({
  id: 'doc-register',
  title: 'Documents and drawings',
  intro: 'A drawing and document register: number, title, revision, date and who it was issued to. Keeps the latest revision of each sheet clear during submissions.',
  columns: [
    { key: 'no', label: 'Drawing / doc no.' },
    { key: 'title', label: 'Title', width: 220 },
    { key: 'rev', label: 'Rev', width: 70 },
    { key: 'date', label: 'Date', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', options: ['Draft', 'For comment', 'For approval', 'Approved', 'Superseded'] },
    { key: 'to', label: 'Issued to' },
  ],
  initial: [
    { no: 'P-01', title: 'Location and site plan', rev: 'A', date: '', status: 'Draft', to: '' },
    { no: 'P-02', title: 'Existing land use', rev: 'A', date: '', status: 'Draft', to: '' },
    { no: 'P-03', title: 'Proposed layout plan', rev: 'A', date: '', status: 'Draft', to: '' },
  ],
  statusKey: 'status', goodStatuses: ['Approved'], badStatuses: ['Superseded'],
});
