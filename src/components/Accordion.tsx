import { ChevronRight, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type ReactNode } from 'react';

/** Folds secondary content. Printing always shows it. */
export function Accordion({ title, icon: Icon, children, defaultOpen = false, badge, className = '', open: controlled, onToggle, lead }: { title: string; icon?: LucideIcon; children: ReactNode; defaultOpen?: boolean; badge?: ReactNode; className?: string; /** Controlled mode: the parent decides which one is open. */ open?: boolean; onToggle?: () => void; /** Replaces the chevron on the left; the chevron moves to the right. */ lead?: ReactNode }) {
  const [own, setOpen] = useState(defaultOpen);
  const open = controlled ?? own;
  const chevron = <ChevronRight size={16} strokeWidth={1.5} className={`shrink-0 text-slate-500 transition-transform duration-200 ease-[var(--ease-out)] ${open ? 'rotate-90' : ''}`} />;
  return (
    <div className={`border-t border-slate-200 ${className}`}>
      <button type="button" onClick={onToggle ?? (() => setOpen((o) => !o))} aria-expanded={open} className="group flex min-h-12 w-full items-center gap-2.5 text-left text-[15px] font-semibold text-navy-950">
        {lead ?? chevron}
        {Icon ? <Icon size={16} strokeWidth={1.5} className="shrink-0 text-slate-500" /> : null}
        <span className="flex-1 transition-colors duration-150 group-hover:text-navy-700">{title}</span>
        {badge}
        {lead ? chevron : null}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className={`pb-4 text-sm leading-6 text-slate-600 ${lead ? 'pl-8' : 'pl-[26px]'}`}>{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
      {!open && <div className="print-only pb-3 text-sm">{children}</div>}
    </div>
  );
}
