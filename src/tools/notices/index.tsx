import { makeRegister, daysBetween } from '../../components/makeRegister';

export default makeRegister({
  id: 'notices',
  title: 'Notifications and gazettes',
  intro: 'Keep a list of notifications, gazettes and public notices that affect your area: master plan approvals, land use reclassification notices, objection windows. FPro cannot fetch these offline; enter them from the gazette or the authority website.',
  columns: [
    { key: 'date', label: 'Date issued', type: 'date' },
    { key: 'authority', label: 'Authority' },
    { key: 'ref', label: 'Notification no.' },
    { key: 'subject', label: 'Subject', type: 'long' },
    { key: 'area', label: 'Area affected' },
    { key: 'deadline', label: 'Objection deadline', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', options: ['Open for objections', 'Objection filed', 'Final', 'Read only'] },
  ],
  initial: [{ date: '', authority: '', ref: '', subject: '', area: '', deadline: '', status: 'Open for objections' }],
  statusKey: 'status', goodStatuses: ['Final', 'Objection filed'], badStatuses: ['Open for objections'],
  derived: [{ label: 'Days left', value: (r) => (r.deadline ? -Number(daysBetween(r.deadline)) : ''), tone: (r) => (r.deadline && -Number(daysBetween(r.deadline)) < 7 ? 'bad' : undefined) }],
  notes: ['Days left counts from today to the objection deadline. A negative number means the window has closed.'],
});
