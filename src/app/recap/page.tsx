import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { IncidentRow } from '@/components/home/IncidentRow';
import { findTerm } from '@/knowledge/glossary';
import { HibpRecent, LeakSitePanel } from '@/components/IntelPanels';
import { getIncidents, getLeakSiteStats, getRecentHibpBreaches, prisma, type LeakSiteStats } from '@/lib/db';
import { shortDate } from '@/lib/format';
import { isOwner } from '@/lib/owner';
import type { IncidentListItem } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Weekly recap — CyberPulse' };

const DAY = 86400000;

export default async function RecapPage() {
  const now = new Date();
  const since = new Date(now.getTime() - 7 * DAY);
  const owner = isOwner();

  const [byType, conceptRows, kev, feed, leakSites, hibp] = await Promise.all([
    prisma.incident.groupBy({ by: ['attackType'], where: { publishedAt: { gte: since }, attackType: { not: null } }, _count: { _all: true } }),
    prisma.incidentConcept.groupBy({ by: ['conceptSlug'], where: { incident: { publishedAt: { gte: since } } }, _count: { _all: true } }),
    prisma.vulnerability.findMany({
      where: { kev: true, incidents: { some: { incident: { publishedAt: { gte: since } } } } },
      orderBy: { kevDateAdded: { sort: 'desc', nulls: 'last' } },
      take: 8,
      select: { cveId: true, kevVendor: true, kevProduct: true, cvssScore: true },
    }),
    getIncidents({ range: '7d', limit: 200 }).catch(() => ({ incidents: [] as IncidentListItem[], total: 0 })),
    getLeakSiteStats(7).catch((): LeakSiteStats | null => null),
    getRecentHibpBreaches(7, 8).catch(() => []),
  ]);

  const total = feed.total;
  const top = [...feed.incidents].sort((a, b) => (b.riskScore ?? -1) - (a.riskScore ?? -1)).slice(0, 5);
  const types = byType.map((t) => ({ label: t.attackType ?? 'Other', count: t._count._all })).filter((t) => t.label !== 'Other').sort((a, b) => b.count - a.count);
  const maxType = Math.max(1, ...types.map((t) => t.count));
  const concepts = conceptRows
    .map((c) => ({ term: findTerm(c.conceptSlug), count: c._count._all }))
    .filter((c): c is { term: NonNullable<typeof c.term>; count: number } => Boolean(c.term))
    .filter((c) => c.term.level !== 'beginner' || c.count >= 5)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const mine = owner
    ? await Promise.all([
        prisma.readingLog.count({ where: { readAt: { gte: since } } }),
        prisma.flashcard.count({ where: { lastReviewedAt: { gte: since } } }),
        prisma.flashcard.count({ where: { createdAt: { gte: since } } }),
        prisma.quizAttempt.groupBy({ by: ['correct'], where: { answeredAt: { gte: since } }, _count: { _all: true } }),
      ])
    : null;

  return (
    <main className="mx-auto max-w-page px-4 pt-10 sm:px-6">
      <p className="eyebrow">
        {shortDate(since.toISOString())} – {shortDate(now.toISOString())}
      </p>
      <h1 className="mt-1 font-display text-5xl font-extrabold tracking-tight">Weekly recap</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        {total.toLocaleString('en-US')} stories this week. Here’s what mattered, what attackers were exploiting, and the concepts worth knowing.
      </p>

      {mine && (
        <section className="mt-8 rounded-2xl border border-accent/30 bg-accent/[0.07] p-5">
          <h2 className="font-display text-lg font-semibold">Your week</h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
            <li><span className="tabular block font-display text-2xl font-bold">{mine[0]}</span>stories read</li>
            <li><span className="tabular block font-display text-2xl font-bold">{mine[1]}</span>concepts reviewed</li>
            <li><span className="tabular block font-display text-2xl font-bold">{mine[2]}</span>new concepts</li>
            <li>
              <span className="tabular block font-display text-2xl font-bold">
                {(() => {
                  const answered = mine[3].reduce((s, q) => s + q._count._all, 0);
                  const correct = mine[3].find((q) => q.correct)?._count._all ?? 0;
                  return answered ? `${Math.round((correct / answered) * 100)}%` : '—';
                })()}
              </span>
              quiz accuracy
            </li>
          </ul>
        </section>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-10">
          <section>
            <h2 className="font-display text-2xl font-bold tracking-tight">Top stories of the week</h2>
            <div className="mt-3 divide-y divide-line">{top.map((incident) => <IncidentRow key={incident.id} incident={incident} />)}</div>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold tracking-tight">Concepts of the week</h2>
            <p className="mt-1 text-sm text-muted">The ideas that came up most often. If any are unfamiliar, start there.</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {concepts.map(({ term, count }) => (
                <li key={term.slug}>
                  <Link href={`/learn/${term.slug}`} className="card block h-full p-4 hover:border-line-strong">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{term.term}</span>
                      <span className="tabular font-mono text-xs text-subtle">{count} stories</span>
                    </span>
                    <span className="mt-1 block text-sm text-muted">{term.short}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <ShieldAlert className="h-5 w-5 text-sev-critical" aria-hidden="true" /> Exploited this week
            </h2>
            <p className="mt-1 text-xs text-muted">CVEs in this week’s news that CISA confirms attackers are using.</p>
            {kev.length === 0 ? (
              <p className="mt-3 text-sm text-subtle">None this week.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {kev.map((v) => (
                  <li key={v.cveId} className="flex justify-between gap-2">
                    <a href={`https://nvd.nist.gov/vuln/detail/${v.cveId}`} target="_blank" rel="noopener noreferrer" className="font-mono font-semibold hover:text-accent">{v.cveId}</a>
                    <span className="truncate text-right text-muted">{[v.kevVendor, v.kevProduct].filter(Boolean).join(' ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {leakSites && <LeakSitePanel stats={leakSites} days={7} />}
          <HibpRecent breaches={hibp} days={7} />
          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">What happened, by type</h2>
            <ul className="mt-3 space-y-2.5">
              {types.map((t) => (
                <li key={t.label}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-muted">{t.label}</span>
                    <span className="tabular font-mono text-xs">{t.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-2">
                    <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.max(4, (t.count / maxType) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
