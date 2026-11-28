import { makeRegister } from '../../components/makeRegister';

export default makeRegister({
  id: 'participation',
  title: 'Public comments',
  intro: 'Log comments from hearings, workshops and written objections. Tag each with a theme and sentiment; the chart shows what people raised most, and the response column records how the plan answered.',
  columns: [
    { key: 'date', label: 'Date', type: 'date' },
    { key: 'group', label: 'Group', type: 'select', options: ['Residents', 'Traders', 'Landowners', 'Women', 'Youth', 'Officials', 'Other'] },
    { key: 'channel', label: 'Channel', type: 'select', options: ['Hearing', 'Workshop', 'Written', 'Survey', 'Online'] },
    { key: 'theme', label: 'Theme', type: 'select', options: ['Roads and traffic', 'Water and drainage', 'Land use', 'Housing', 'Parks', 'Compensation', 'Other'] },
    { key: 'sentiment', label: 'Sentiment', type: 'select', options: ['Support', 'Neutral', 'Concern', 'Objection'] },
    { key: 'comment', label: 'Comment', type: 'long' },
    { key: 'response', label: 'Plan response', type: 'long' },
  ],
  initial: [{ date: '', group: 'Residents', channel: 'Hearing', theme: 'Roads and traffic', sentiment: 'Concern', comment: '', response: '' }],
  statusKey: 'sentiment', goodStatuses: ['Support'], badStatuses: ['Objection'],
  summary: (rows) => {
    const t = Object.entries(rows.reduce<Record<string, number>>((a, r) => { a[r.theme] = (a[r.theme] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...t.map((x) => x[1]));
    return (
      <div className="rounded-2xl border border-navy-950/[0.08] bg-white p-5">
        <div className="mb-3 text-sm font-medium text-navy-950">Themes raised</div>
        <div className="space-y-2">
          {t.map(([k, n], i) => (
            <div key={k} className="grid grid-cols-[160px_1fr_40px] items-center gap-3 text-sm">
              <span className="text-slate-600">{k}</span>
              <span className="h-2 rounded-sm" style={{ width: `${(n / max) * 100}%`, background: i === 0 ? '#f2b92b' : '#b0ada3' }} />
              <span className="num text-right text-navy-950">{n}</span>
            </div>
          ))}
        </div>
      </div>
    );
  },
});
