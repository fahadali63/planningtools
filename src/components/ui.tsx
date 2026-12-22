// Buttons, chips, tags and section headings from the design file.
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, CircleAlert, TriangleAlert, BookOpen, type LucideIcon } from 'lucide-react';

type Kind = 'primary' | 'accent' | 'secondary' | 'dark';
const KIND: Record<Kind, [string, string]> = {
  primary: ['bg-navy-950 text-white hover:bg-navy-700', 'bg-white text-navy-950'],
  accent: ['bg-coral text-[#fff] hover:bg-coral-press', 'bg-[#fff] text-ink'],
  secondary: ['bg-white text-navy-950 border border-slate-200 hover:border-navy-950/40', 'bg-navy-950 text-white'],
  dark: ['on-dark text-[#fff] hover:bg-[#ffffff26]', 'bg-[#fff] text-ink'],
};
const base = 'group inline-flex shrink-0 items-center justify-center rounded-full font-semibold whitespace-nowrap transition-[background-color,border-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] disabled:opacity-50';

interface PillProps { children: ReactNode; to?: string; href?: string; onClick?: ButtonHTMLAttributes<HTMLButtonElement>['onClick']; kind?: Kind; arrow?: boolean; icon?: LucideIcon; className?: string; disabled?: boolean; type?: 'button' | 'submit'; small?: boolean }

/** The pill button. With `arrow` it carries a round chip that lifts on hover. */
export function Pill({ children, to, href, onClick, kind = 'primary', arrow = false, icon: Icon, className = '', disabled, type = 'button', small }: PillProps) {
  const [skin, chip] = KIND[kind];
  const cls = `${base} ${skin} ${small ? 'h-10 text-[13px]' : 'h-12 text-sm'} ${arrow ? (small ? 'pl-4 pr-1.5 gap-3' : 'pl-[22px] pr-1.5 gap-3.5') : small ? 'px-4 gap-2' : 'px-[22px] gap-2'} ${className}`;
  const body = <>{Icon && <Icon size={16} strokeWidth={1.75} />}{children}{arrow && <span className={`grid place-items-center rounded-full transition-transform duration-150 ease-[var(--ease-out)] group-hover:translate-x-px group-hover:-translate-y-px ${small ? 'h-7 w-7' : 'h-9 w-9'} ${chip}`}><ArrowUpRight size={small ? 15 : 18} strokeWidth={2} /></span>}</>;
  if (to) return <Link to={to} className={cls} onClick={onClick as never}>{body}</Link>;
  if (href) return <a href={href} className={cls}>{body}</a>;
  return <button type={type} onClick={onClick} disabled={disabled} className={cls}>{body}</button>;
}

/** Round icon button for dark panels. */
export function RoundButton({ icon: Icon, label, onClick, to, light = false }: { icon: LucideIcon; label: string; onClick?: () => void; to?: string; light?: boolean }) {
  const cls = `grid h-12 w-12 shrink-0 place-items-center rounded-full transition-[background-color,transform] duration-150 active:scale-[0.97] ${light ? 'border border-slate-200 bg-white text-navy-950 hover:border-navy-950/40' : 'on-dark text-white hover:bg-white/15'}`;
  const icon = <Icon size={19} strokeWidth={1.75} />;
  return to ? <Link to={to} aria-label={label} title={label} className={cls}>{icon}</Link> : <button type="button" onClick={onClick} aria-label={label} title={label} className={cls}>{icon}</button>;
}

export function Chip({ children, active = false, onClick, dark = false, count }: { children: ReactNode; active?: boolean; onClick?: () => void; dark?: boolean; count?: number }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150 active:scale-[0.98] ${dark ? 'on-dark text-white hover:bg-white/15' : active ? 'bg-navy-950 text-white' : 'border border-slate-200 bg-white text-navy-950 hover:border-navy-950/40'}`}>
      {children}{count !== undefined && <span className={`num font-mono text-[11px] font-normal ${active ? 'text-white/70' : 'text-slate-500'}`}>{count}</span>}
    </button>
  );
}

export function Keycap({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-md border border-slate-200 bg-slate-100 px-1.5 font-mono text-[11px] leading-none text-slate-600">{children}</kbd>;
}
export const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

export const refText = (r?: { clause: string; page: number | string | null } | null) => (r ? `§ ${r.clause}${r.page ? ` · p ${r.page}` : ''}` : '');
export function ClauseRef({ children }: { children: ReactNode }) { return <span className="ref ref-tag">{children}</span>; }

const STATUS = {
  pass: ['bg-good-soft text-good', Check, 'Within limit'],
  check: ['bg-warn-soft text-warn', TriangleAlert, 'Check with authority'],
  fail: ['bg-bad-soft text-bad', CircleAlert, 'Outside limit'],
  library: ['bg-good-soft text-good', BookOpen, 'From the library'],
  missing: ['bg-bad-soft text-bad', CircleAlert, 'Not in library'],
} as const;
export function StatusBadge({ kind, children }: { kind: keyof typeof STATUS; children?: ReactNode }) {
  const [cls, Icon, text] = STATUS[kind];
  return <span className={`inline-flex h-[26px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ${cls}`}><Icon size={13} strokeWidth={2} />{children ?? text}</span>;
}

/** Eyebrow, heading, and an optional action on the right. */
export function SectionHead({ eyebrow, title, children, dark = false, id }: { eyebrow: ReactNode; title: ReactNode; children?: ReactNode; dark?: boolean; id?: string }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div><p className={`eyebrow ${dark ? 'text-white/65' : 'text-coral-text'}`}>{eyebrow}</p><h2 id={id} className="head-1 mt-2">{title}</h2></div>
      {children}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`relative h-[26px] w-11 shrink-0 rounded-full transition-colors duration-150 ${checked ? 'bg-navy-950' : 'bg-slate-300'}`}>
      <span className={`absolute left-[3px] top-[3px] h-5 w-5 rounded-full bg-white transition-transform duration-150 ease-[var(--ease-out)] ${checked ? 'translate-x-[18px]' : ''}`} />
    </button>
  );
}
