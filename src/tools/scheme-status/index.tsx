import { makeRegister } from '../../components/makeRegister';

export default makeRegister({
  id: 'scheme-status',
  title: 'Housing scheme status',
  intro: 'Record the approval status of housing schemes you check (approved, under process, illegal). FPro works offline, so it cannot query the authority lists; copy the status from the authority website or office and note the date you checked.',
  columns: [
    { key: 'name', label: 'Scheme name', width: 200 },
    { key: 'location', label: 'Location' },
    { key: 'authority', label: 'Authority', type: 'select', options: ['LDA', 'RDA', 'FDA', 'GDA', 'MDA', 'Local government', 'Other'] },
    { key: 'status', label: 'Status', type: 'select', options: ['Approved', 'Under process', 'Illegal / unapproved', 'Not checked'] },
    { key: 'ref', label: 'Approval / letter no.' },
    { key: 'checked', label: 'Checked on', type: 'date' },
    { key: 'source', label: 'Where checked' },
  ],
  initial: [{ name: '', location: '', authority: 'LDA', status: 'Not checked', ref: '', checked: '', source: '' }],
  statusKey: 'status', goodStatuses: ['Approved'], badStatuses: ['Illegal / unapproved'],
  notes: ['Status changes. Always confirm with the authority before buying, investing or advising.'],
});
