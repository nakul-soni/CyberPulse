import Link from 'next/link';
import { ExploitedChip, SeverityBadge, cn } from '@/components/SeverityBadge';
import { timeAgo } from '@/lib/format';
import { SEVERITY_STYLE } from '@/lib/severity';
import type { IncidentListItem } from '@/lib/types';

export function IncidentRow({ incident }: { incident: IncidentListItem }) {
  const sev = SEVERITY_STYLE[incident.severity ?? 'Unrated'];
  const pending = !incident.summary && (incident.status === 'pending' || incident.status === 'analyzing');
  return (
    <article className="group relative">
      <Link
        href={`/incident/${incident.id}`}
        className="relative flex gap-4 rounded-xl px-3 py-4 transition-colors hover:bg-surface-2 sm:px-4"
      >
        <span className={cn('mt-1 w-1 shrink-0 self-stretch rounded-full', sev.bar)} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <SeverityBadge severity={incident.severity} score={incident.riskScore} />
            <ExploitedChip count={incident.exploitedCves.length} />
            {incident.attackType && <span className="chip py-0.5 text-[11px]">{incident.attackType}</span>}
            {incident.cveCount > 0 && (
              <span className="chip py-0.5 font-mono text-[11px]">
                {incident.cveCount} CVE{incident.cveCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <h3 className="font-display text-lg font-semibold leading-snug tracking-tight text-fg text-pretty group-hover:text-accent">
            {incident.title}
          </h3>
          {incident.summary ? (
            <p className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-muted">{incident.summary}</p>
          ) : incident.excerpt ? (
            <p className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-muted">
              <span className="mr-1.5 rounded bg-surface-2 px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-subtle">
                Publisher excerpt
              </span>
              {incident.excerpt}
            </p>
          ) : (
            <p className="mt-1.5 text-sm italic text-subtle">{pending ? 'Plain-English summary not ready yet.' : 'No summary available. Open for details.'}</p>
          )}
          <p className="mt-2 flex items-center gap-2 text-xs text-subtle">
            <span className="font-medium text-muted">{incident.source}</span>
            {incident.alsoReportedBy.length > 0 && (
              <span title={`Also reported by ${incident.alsoReportedBy.join(', ')}`}>
                + {incident.alsoReportedBy.length} more {incident.alsoReportedBy.length === 1 ? 'outlet' : 'outlets'}
              </span>
            )}
            <span aria-hidden="true">·</span>
            <time dateTime={incident.publishedAt} suppressHydrationWarning>{timeAgo(incident.publishedAt)}</time>
          </p>
        </div>
      </Link>
    </article>
  );
}
