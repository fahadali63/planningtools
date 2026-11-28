import { ChevronRight, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type ReactNode } from 'react';

/** Folds secondary content. Printing always shows it. */
export function Accordion({ title, icon: Icon, children, defaultOpen = false, badge, className = '' }: { title: string; icon?: LucideIcon; children: ReactNode; defaultOpen?: boolean; badge?: ReactNode; className?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`border-t border-navy-950/[0.08] ${className}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="group flex h-11 w-full items-center gap-2.5 text-left text-sm text-navy-950">
        <ChevronRight size={16} strokeWidth={1.5} className={`shrink-0 text-slate-400 transition-transform duration-200 ease-[var(--ease-out)] ${open ? 'rotate-90' : ''}`} />
        {Icon ? <Icon size={16} strokeWidth={1.5} className="shrink-0 text-slate-400" /> : null}
        <span className="flex-1 transition-colors duration-150 group-hover:text-navy-700">{title}</span>
        {badge}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="pb-4 pl-[26px] text-sm leading-6 text-slate-600">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
      {!open && <div className="print-only pb-3 text-sm">{children}</div>}
    </div>
  );
}
