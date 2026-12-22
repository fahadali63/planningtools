// The FPro Tools mark and lockup, exported from the brand file. Do not redraw them.
export function LogoMark({ size = 40, white = false, className = '' }: { size?: number; white?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden className={`shrink-0 ${className}`}>
      <path d="M0 31V9C0 4.03 4.03 0 9 0H33C36.87 0 40 3.13 40 7V7C40 10.87 36.87 14 33 14H18C16.34 14 15 15.34 15 17V17C15 18.66 16.34 20 18 20H25.5C28.54 20 31 22.46 31 25.5V25.5C31 28.54 28.54 31 25.5 31H18C16.34 31 15 32.34 15 34V34C15 37.31 12.31 40 9 40V40C4.03 40 0 35.97 0 31Z" fill={white ? '#fff' : 'currentColor'} />
      <rect x="24" y="32" width="8" height="8" rx="2.5" fill="#F25C54" />
    </svg>
  );
}

export function Logo({ size = 40, white = false }: { size?: number; white?: boolean }) {
  return (
    <span className={`inline-flex items-center ${white ? 'text-white' : 'text-navy-950'}`} style={{ gap: size / 4 }}>
      <LogoMark size={size} white={white} />
      <span className="flex flex-col font-extrabold leading-[0.95]" style={{ fontSize: size * 0.475 }}>
        <span style={{ letterSpacing: '0.137em' }}>FPRO</span><span style={{ letterSpacing: '-0.01em' }}>TOOLS</span>
      </span>
    </span>
  );
}
