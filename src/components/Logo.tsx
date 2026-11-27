export function LogoMark({ className = 'h-8 w-8', animated = false }: { className?: string; animated?: boolean }) {
  return (
    <span className={`relative inline-flex items-center justify-center rounded-[10px] bg-fg text-bg ${className}`} aria-hidden="true">
      <svg viewBox="0 0 32 32" className="h-[70%] w-[70%]" fill="none">
        <path
          d="M2 17h7l2.5-6 4 13 3.5-15 3 8H30"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={animated ? ({ strokeDasharray: 80, ['--dash' as string]: 80 } as React.CSSProperties) : undefined}
          className={animated ? 'animate-draw-line' : undefined}
        />
      </svg>
      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-bg bg-sev-critical" />
    </span>
  );
}
