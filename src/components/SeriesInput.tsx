/** Textarea for pasting a column or two-column table (e.g. year, value) from Excel. */
export function SeriesInput({ label, value, onChange, rows = 8, placeholder, help }: { label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string; help?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] leading-5 text-navy-900">{label}</span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder}
        className="w-full rounded-[10px] border border-navy-950/[0.14] bg-white px-3 py-2 font-mono text-xs leading-5 outline-none focus:border-navy-950/40 focus:shadow-[0_0_0_3px_rgba(242,185,43,0.35)]" />
      {help && <span className="mt-1 block text-xs leading-5 text-slate-500">{help}</span>}
    </label>
  );
}
