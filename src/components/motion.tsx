// Small presentation helpers. Motion here only explains something: a press, a menu, one entrance.
import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { useTheme } from '../lib/theme';
import type { LucideIcon } from 'lucide-react';

/** Page title in the display face. Static: headings do not animate. */
export function HoverHeading({ text, as = 'h1', className = '' }: { text: string; as?: 'h1' | 'h2' | 'h3'; className?: string }) {
  const Tag = as;
  return <Tag className={`font-display font-medium tracking-[-0.02em] ${className}`}>{text}</Tag>;
}

/** Plain surface. Kept as a name so older imports still work. */
export function SpotlightCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

/**
 * Primary action: an ink pill with white text. Hover lightens one step, press scales to 0.98.
 * `hoverLabel` is accepted for compatibility and not shown; the label never swaps under the cursor.
 */
export function CtaButton({
  label, icon: Icon, onClick, type = 'button', size = 'md', className = '', disabled,
}: {
  label: string; hoverLabel?: string; icon?: LucideIcon; onClick?: () => void; type?: 'button' | 'submit'; size?: 'md' | 'lg'; className?: string; disabled?: boolean;
}) {
  const pad = size === 'lg' ? 'h-12 px-5 text-[15px]' : 'h-10 px-4 text-sm';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-full bg-navy-950 font-medium text-white transition-[background-color,transform] duration-150 ease-[var(--ease-out)] hover:bg-navy-700 active:scale-[0.98] disabled:opacity-50 ${pad} ${className}`}
    >
      {label}
      {Icon ? <Icon size={16} strokeWidth={1.75} /> : null}
    </button>
  );
}

/** One short fade and rise, used once per page for the main content. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

/** The F mark from the brand kit. `onDark` is the version for dark surfaces. */
export function BrandMark({ onDark = false, className = 'h-7 w-auto' }: { onDark?: boolean; className?: string }) {
  const dark = useTheme((s) => s.dark);
  return <img src={`/brand/${onDark || dark ? 'symbol-on-dark' : 'symbol-color'}.svg`} alt="" width={24} height={29} className={className} />;
}
