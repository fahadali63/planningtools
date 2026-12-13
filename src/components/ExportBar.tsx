import { Check, Copy, FileSpreadsheet, Printer } from 'lucide-react';
import { useState } from 'react';
import { copyText, downloadExcel, printPage, type Sheet } from '../lib/export';

export function ExportBar({ fileName, getText, getSheets }: { fileName: string; getText: () => string; getSheets: () => Sheet[] }) {
  const [copied, setCopied] = useState(false);
  const btn = 'inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-navy-950 [&_svg]:text-slate-400 hover:[&_svg]:text-navy-950';
  return (
    <div className="export-bar no-print flex items-center gap-0.5">
      <button type="button" className={btn} onClick={async () => { const ok = await copyText(getText()); setCopied(ok); setTimeout(() => setCopied(false), 1500); }}>
        {copied ? <Check size={14} strokeWidth={1.75} /> : <Copy size={14} strokeWidth={1.5} />} {copied ? 'Copied' : 'Copy'}
      </button>
      <button type="button" className={btn} onClick={() => downloadExcel(fileName, getSheets())}>
        <FileSpreadsheet size={14} strokeWidth={1.5} /> Excel
      </button>
      <button type="button" className={btn} onClick={printPage}>
        <Printer size={14} strokeWidth={1.5} /> Print
      </button>
    </div>
  );
}
