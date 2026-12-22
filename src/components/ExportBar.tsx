import { Check, Copy, FileSpreadsheet, Printer } from 'lucide-react';
import { useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { copyText, downloadExcel, printPage, type Sheet } from '../lib/export';
import { addClip } from '../lib/report';
import { ToolContext } from './ToolPage';
import { Pill, RoundButton } from './ui';

/** Copy, Excel, print and "Add to report", shown in the page header. */
export function ExportBar({ fileName, title, getText, getSheets }: { fileName: string; title?: string; getText: () => string; getSheets: () => Sheet[] }) {
  const tool = useContext(ToolContext);
  const [copied, setCopied] = useState(false);
  const [added, setAdded] = useState(false);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 1500); return () => clearTimeout(t); }, [copied]);
  const bar = (
    <div className="export-bar no-print flex flex-wrap items-center gap-2">
      <RoundButton icon={copied ? Check : Copy} label={copied ? 'Copied' : 'Copy the result'} onClick={async () => setCopied(await copyText(getText()))} />
      <RoundButton icon={Printer} label="Print or save as PDF" onClick={printPage} />
      <RoundButton icon={FileSpreadsheet} label="Download as Excel" onClick={() => downloadExcel(fileName, getSheets())} />
      {added
        ? <Link to="/tools/report-builder" className="inline-flex h-12 items-center gap-2 rounded-full bg-[#fff] px-5 text-sm font-semibold text-ink"><Check size={16} strokeWidth={2} /> Added. Open report</Link>
        : <Pill kind="accent" arrow onClick={() => { addClip({ tool: tool?.id ?? '', title: title ?? tool?.name ?? '', text: getText() }); setAdded(true); }}>Add to report</Pill>}
    </div>
  );
  return tool ? tool.actions && createPortal(bar, tool.actions) : bar;
}
