import { makeRegister, daysBetween } from '../../components/makeRegister';

const row = (noc: string, authority: string) => ({ noc, authority, submitted: '', received: '', status: 'Not applied', note: '' });
export default makeRegister({
  id: 'noc-tracker',
  title: 'Approvals and NOCs',
  intro: 'Track each approval and NOC from application to receipt. The starter lists follow the NOC path in your project files (parking plaza and park brief, housing scheme approval). Edit them to match your case.',
  columns: [
    { key: 'noc', label: 'Approval / NOC', width: 220 },
    { key: 'authority', label: 'Authority' },
    { key: 'submitted', label: 'Applied on', type: 'date' },
    { key: 'received', label: 'Received on', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', options: ['Not applied', 'Applied', 'Objection raised', 'Received', 'Not needed'] },
    { key: 'note', label: 'Note', type: 'long' },
  ],
  initial: [row('Traffic impact NOC', 'TEPA'), row('Water and sewer connection NOC', 'WASA'), row('Environmental approval (IEE / EIA)', 'EPA Punjab'), row('Fire safety NOC', 'Rescue 1122'), row('Building plan approval', 'LDA')],
  presets: {
    'Parking plaza / park': [row('Right of way verification', 'LDA / TEPA'), row('Land use conversion (commercial)', 'LDA'), row('Traffic impact NOC', 'TEPA'), row('Water, sewer and rainwater NOC', 'WASA'), row('Environmental approval (IEE)', 'EPA Punjab'), row('Fire safety NOC', 'Rescue 1122'), row('Building plan approval', 'LDA')],
    'Private housing scheme': [row('Title and ownership documents', 'Revenue department'), row('Land use classification check', 'Development authority / LG'), row('Environmental approval (EIA)', 'EPA Punjab'), row('Irrigation / drainage NOC', 'Irrigation department'), row('Electricity NOC', 'DISCO'), row('Gas NOC', 'SNGPL'), row('Layout plan approval', 'Development authority / LG'), row('Water, sewer, drainage design approval', 'WASA / LG')],
  },
  statusKey: 'status', goodStatuses: ['Received', 'Not needed'], badStatuses: ['Objection raised'],
  derived: [{ label: 'Days waiting', value: (r) => (r.submitted ? daysBetween(r.submitted, r.received || undefined) : ''), tone: (r) => (r.submitted && !r.received && Number(daysBetween(r.submitted)) > 60 ? 'bad' : undefined) }],
  notes: ['Days waiting counts from the application date to receipt, or to today if still pending. Pending more than 60 days shows in red.', 'Which NOCs apply depends on the authority and project. Confirm the list with the approving authority.'],
});
