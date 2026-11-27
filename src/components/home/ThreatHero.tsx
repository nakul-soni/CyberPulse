import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/components/SeverityBadge';
import type { Briefing } from '@/lib/briefing';
import { compact, longDate, timeAgo } from '@/lib/format';
import { SEVERITY_STYLE, THREAT_LEVEL_SEVERITY, type ThreatLevel } from '@/lib/severity';
import { PulseChart } from './PulseChart';

const LEVELS: ThreatLevel[] = ['Guarded', 'Elevated', 'High', 'Critical'];

const LEVEL_COPY: Record<ThreatLevel, string> = {
  Guarded: 'Quiet day. Nothing rated high or critical.',
  Elevated: 'Some notable threats. Worth a skim.',
  High: 'Serious threats are active. Check if they affect you.',
  Critical: 'Multiple critical threats. Patch and review now.',
};

function Delta({ now, before, label }: { now: number; before: number; label: string }) {
  const diff = now - before;
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  return (
    <span className="inline-flex items-center gap-0.5 text-xs text-subtle" title={`${before} ${label}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {diff === 0 ? 'same as' : `${Math.abs(diff)} ${diff > 0 ? 'more than' : 'fewer than'}`} {label}
    </span>
  );
}

function StatTile({ label, value, children, href }: { label: string; value: string; children?: React.ReactNode; href?: string }) {
  const body = (
    <>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="tabular mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">{value}</p>
      <div className="mt-1 min-h-[1rem]">{children}</div>
    </>
  );
  return href ? (
    <Link href={href} className="card block p-4 transition-colors hover:border-line-strong">
      {body}
    </Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
}

export function ThreatHero({ briefing }: { briefing: Briefing }) {
  const { window: w, level } = briefing;
  const activeIndex = LEVELS.indexOf(level);
  const levelSev = THREAT_LEVEL_SEVERITY[level];

  const breakdown = [
    { key: 'Critical' as const, value: w.critical },
    { key: 'High' as const, value: w.high },
    { key: 'Medium' as const, value: w.medium },
    { key: 'Low' as const, value: w.low },
    { key: 'Unrated' as const, value: w.unrated },
  ];

  return (
    <section id="briefing" className="relative overflow-hidden border-b border-line">
      <div className="bg-dots absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden="true" />
      <svg className="absolute inset-x-0 top-10 h-40 w-full text-sev-critical/20" viewBox="0 0 1200 160" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0 90 H560 L585 90 L605 40 L628 140 L652 20 L676 110 L690 90 H1060 L1075 90 L1088 62 L1102 118 L1116 90 H1200"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          className="animate-draw-line"
          style={{ strokeDasharray: 1600, ['--dash' as string]: 1600 } as React.CSSProperties}
        />
      </svg>

      <div className="relative mx-auto grid max-w-page gap-10 px-4 pb-12 pt-10 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:gap-14 lg:pb-16 lg:pt-14">
        <div className="animate-rise-in">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="inline-flex items-center gap-2 font-medium text-fg">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-live-ping rounded-full bg-sev-critical/60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-sev-critical" />
              </span>
              Daily threat briefing
            </span>
            <span suppressHydrationWarning>{longDate(briefing.generatedAt)}</span>
            {briefing.lastUpdated && (
              <span className="text-subtle" suppressHydrationWarning>· updated {timeAgo(briefing.lastUpdated)}</span>
            )}
          </p>

          <h1 className="mt-5 font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-balance sm:text-7xl">
            Threat level{' '}
            <span className="relative inline-block">
              {level}
              <span className={cn('absolute -bottom-1 left-0 h-2 w-full rounded-full sm:h-3', SEVERITY_STYLE[levelSev].bar)} aria-hidden="true" />
            </span>
          </h1>

          <div className="mt-7 max-w-md" aria-label={`Threat level ${level}, step ${activeIndex + 1} of 4`}>
            <div className="grid grid-cols-4 gap-1.5">
              {LEVELS.map((l, i) => (
                <span
                  key={l}
                  className={cn('h-2 rounded-full', i <= activeIndex ? SEVERITY_STYLE[THREAT_LEVEL_SEVERITY[l]].bar : 'bg-line')}
                />
              ))}
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5 text-[11px]">
              {LEVELS.map((l) => (
                <span key={l} className={l === level ? 'font-semibold text-fg' : 'text-subtle'}>{l}</span>
              ))}
            </div>
          </div>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted text-pretty sm:text-xl">
            <span className="font-semibold text-fg">{LEVEL_COPY[level]}</span> {briefing.reason}
          </p>

          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Last 24 hours by severity">
            {breakdown.map((b) => (
              <li key={b.key} className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm', SEVERITY_STYLE[b.key].soft)}>
                <span className={cn('h-2 w-2 rounded-full', SEVERITY_STYLE[b.key].dot)} aria-hidden="true" />
                <span className="text-muted">{b.key}</span>
                <span className="tabular font-mono font-semibold text-fg">{b.value}</span>
              </li>
            ))}
          </ul>

          <p className="mt-5 text-xs text-subtle">
            Level is based on verified severity of the last 24 hours.{' '}
            <Link href="/methodology#threat-level" className="link-underline text-muted">How it’s calculated</Link>
          </p>
        </div>

        <div className="animate-rise-in space-y-4 [animation-delay:120ms]">
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="Stories · last 24h" value={compact(w.total)}>
              <Delta now={w.total} before={w.previousTotal} label="the day before" />
            </StatTile>
            <StatTile label="Critical & high · 24h" value={compact(w.critical + w.high)}>
              <Delta now={w.critical + w.high} before={w.previousSerious} label="the day before" />
            </StatTile>
            <StatTile label="Exploited CVEs in the news" value={compact(w.exploitedCves)} href="#exploited">
              <span className="text-xs text-subtle">confirmed by CISA KEV · 24h</span>
            </StatTile>
            <StatTile label="Stories · last 7 days" value={compact(briefing.weekTotal)} href="#feed">
              <span className="text-xs text-subtle">from {briefing.sources.length} sources</span>
            </StatTile>
          </div>
          <div className="card p-4 sm:p-5">
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-base font-semibold">The pulse</h2>
              <span className="text-xs text-subtle">stories per day · 14 days</span>
            </div>
            <PulseChart days={briefing.pulse} />
          </div>
        </div>
      </div>
    </section>
  );
}
