import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { SEVERITY_STYLE } from '@/lib/severity';
import type { Severity } from '@/lib/types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function SeverityBadge({
  severity,
  score,
  size = 'sm',
  className,
}: {
  severity: Severity | null;
  score?: number | null;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const key = severity ?? 'Unrated';
  const style = SEVERITY_STYLE[key];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border font-semibold text-fg',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs',
        style.soft,
        className
      )}
      title={severity ? `${severity} severity${score != null ? ` · risk score ${score}/100` : ''}` : 'Unrated: not enough verified evidence to rate'}
    >
      <span className={cn('h-2 w-2 rounded-full', style.dot, key === 'Critical' && 'animate-pulse')} aria-hidden="true" />
      {key}
      {severity && score != null && <span className="tabular font-mono font-normal text-subtle">{score}</span>}
    </span>
  );
}

export function ExploitedChip({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sev-critical px-2 py-0.5 text-[11px] font-semibold text-white dark:text-black"
      title="At least one CVE in this story is in CISA's Known Exploited Vulnerabilities catalog"
    >
      <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
        <path d="M6 1 11 10H1z" fill="currentColor" />
      </svg>
      Exploited in the wild
    </span>
  );
}
