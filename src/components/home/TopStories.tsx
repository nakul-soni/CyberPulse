import Link from 'next/link';
import { ArrowRight, Info } from 'lucide-react';
import { ExploitedChip, SeverityBadge, cn } from '@/components/SeverityBadge';
import { timeAgo } from '@/lib/format';
import { SEVERITY_STYLE } from '@/lib/severity';
import type { IncidentListItem } from '@/lib/types';

function WhyLine({ reason }: { reason: string | null }) {
  if (!reason) return null;
  return (
    <p className="flex items-start gap-1.5 text-xs text-muted">
      <Info className="mt-px h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden="true" />
      <span>
        <span className="font-semibold text-fg">Why it matters:</span> {reason}
      </span>
    </p>
  );
}

function Meta({ incident }: { incident: IncidentListItem }) {
  return (
    <p className="text-xs text-subtle">
      <span className="font-medium text-muted">{incident.source}</span> ·{' '}
      <time dateTime={incident.publishedAt} suppressHydrationWarning>{timeAgo(incident.publishedAt)}</time>
    </p>
  );
}

export function TopStories({ stories }: { stories: IncidentListItem[] }) {
  if (stories.length === 0) return null;
  const [lead, ...rest] = stories;
  const leadSev = SEVERITY_STYLE[lead.severity ?? 'Unrated'];

  return (
    <section className="mx-auto max-w-page px-4 pt-12 sm:px-6" aria-labelledby="top-stories">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Ranked by verified risk · last 72h</p>
          <h2 id="top-stories" className="mt-1 font-display text-3xl font-bold tracking-tight">Top stories</h2>
        </div>
        <Link href="#feed" className="hidden items-center gap-1 text-sm text-muted hover:text-fg sm:inline-flex">
          All stories <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Link
          href={`/incident/${lead.id}`}
          className="card group relative flex flex-col overflow-hidden p-6 transition-colors hover:border-line-strong sm:p-8"
        >
          <span className={cn('absolute inset-x-0 top-0 h-1.5', leadSev.bar)} aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={lead.severity} score={lead.riskScore} size="md" />
            <ExploitedChip count={lead.exploitedCves.length} />
            {lead.attackType && <span className="chip">{lead.attackType}</span>}
          </div>
          <h3 className="mt-5 font-display text-3xl font-bold leading-tight tracking-tight text-balance group-hover:text-accent sm:text-4xl">
            {lead.title}
          </h3>
          {lead.summary ? (
            <p className="mt-4 text-lg leading-relaxed text-muted text-pretty">{lead.summary}</p>
          ) : lead.excerpt ? (
            <p className="mt-4 text-lg leading-relaxed text-muted text-pretty">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-subtle">From the publisher</span>
              {lead.excerpt}
            </p>
          ) : null}
          <div className="mt-auto space-y-3 pt-6">
            <WhyLine reason={lead.topFactor} />
            <div className="flex items-center justify-between gap-4">
              <Meta incident={lead} />
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-accent">
                Read the briefing <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </div>
        </Link>

        <div className="grid gap-4">
          {rest.map((story) => (
            <Link
              key={story.id}
              href={`/incident/${story.id}`}
              className="card group relative flex gap-4 overflow-hidden p-5 transition-colors hover:border-line-strong"
            >
              <span className={cn('w-1 shrink-0 rounded-full', SEVERITY_STYLE[story.severity ?? 'Unrated'].bar)} aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <SeverityBadge severity={story.severity} score={story.riskScore} />
                  <ExploitedChip count={story.exploitedCves.length} />
                </div>
                <h3 className="font-display text-lg font-semibold leading-snug tracking-tight group-hover:text-accent">{story.title}</h3>
                <WhyLine reason={story.topFactor} />
                <Meta incident={story} />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
