import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Bookmark, BookOpen, CheckCircle2, Flame, NotebookPen } from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { SeverityBadge } from '@/components/SeverityBadge';
import { findTerm } from '@/knowledge/glossary';
import { parseSeverity, prisma } from '@/lib/db';
import { timeAgo } from '@/lib/format';
import { isOwner } from '@/lib/owner';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My reading — CyberPulse' };

const DAY = 86400000;

function streakDays(dates: Date[], now = new Date()): number {
  const days = new Set(dates.map((d) => d.toISOString().slice(0, 10)));
  let streak = 0;
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setTime(cursor.getTime() - DAY);
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setTime(cursor.getTime() - DAY);
  }
  return streak;
}

const storySelect = { id: true, title: true, source: true, severity: true, riskScore: true, publishedAt: true } as const;

export default async function MyReadingPage() {
  if (!isOwner()) redirect('/login?next=/me');

  const [reads, bookmarks, notes, readCount, weekCount] = await Promise.all([
    prisma.readingLog.findMany({ where: { readAt: { not: null } }, orderBy: { readAt: 'desc' }, take: 400, select: { readAt: true, incident: { select: storySelect } } }),
    prisma.readingLog.findMany({ where: { bookmarked: true }, orderBy: { updatedAt: 'desc' }, take: 50, select: { incident: { select: storySelect } } }),
    prisma.readingLog.findMany({ where: { note: { not: null } }, orderBy: { updatedAt: 'desc' }, take: 30, select: { note: true, updatedAt: true, incident: { select: storySelect } } }),
    prisma.readingLog.count({ where: { readAt: { not: null } } }),
    prisma.readingLog.count({ where: { readAt: { gte: new Date(Date.now() - 7 * DAY) } } }),
  ]);

  const readIds = reads.map((r) => r.incident.id);
  const conceptRows = readIds.length
    ? await prisma.incidentConcept.groupBy({ by: ['conceptSlug'], where: { incidentId: { in: readIds } }, _count: { _all: true } })
    : [];
  const concepts = conceptRows
    .map((c) => ({ term: findTerm(c.conceptSlug), count: c._count._all }))
    .filter((c): c is { term: NonNullable<typeof c.term>; count: number } => Boolean(c.term))
    .sort((a, b) => b.count - a.count);
  const streak = streakDays(reads.map((r) => r.readAt as Date));

  const stats = [
    { label: 'Stories read', value: readCount, icon: CheckCircle2 },
    { label: 'Read this week', value: weekCount, icon: BookOpen },
    { label: 'Day streak', value: streak, icon: Flame },
    { label: 'Concepts met', value: concepts.length, icon: NotebookPen },
  ];

  return (
    <main className="mx-auto max-w-page px-4 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Private</p>
          <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight">My reading</h1>
        </div>
        <SignOutButton />
      </div>

      <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label} className="card p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <s.icon className="h-3.5 w-3.5" aria-hidden="true" /> {s.label}
            </p>
            <p className="tabular mt-1 font-display text-3xl font-bold">{s.value}</p>
          </li>
        ))}
      </ul>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-10">
          <section>
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
              <Bookmark className="h-5 w-5 text-subtle" /> Bookmarks
            </h2>
            {bookmarks.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No bookmarks yet. Use “Bookmark” on any story to save it here.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">
                {bookmarks.map(({ incident }) => (
                  <li key={incident.id} className="flex items-start gap-3 p-4">
                    <SeverityBadge severity={parseSeverity(incident.severity) ?? null} score={incident.riskScore} />
                    <Link href={`/incident/${incident.id}`} className="font-medium hover:text-accent">{incident.title}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
              <NotebookPen className="h-5 w-5 text-subtle" /> My notes
            </h2>
            {notes.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Notes you write on stories appear here.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {notes.map(({ note, updatedAt, incident }) => (
                  <li key={incident.id} className="card p-4">
                    <Link href={`/incident/${incident.id}`} className="text-sm font-semibold hover:text-accent">{incident.title}</Link>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{note}</p>
                    <p className="mt-2 text-xs text-subtle" suppressHydrationWarning>{timeAgo(updatedAt.toISOString())}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
              <CheckCircle2 className="h-5 w-5 text-subtle" /> Recently read
            </h2>
            {reads.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Mark stories as read to build your history and streak.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface">
                {reads.slice(0, 25).map(({ incident, readAt }) => (
                  <li key={incident.id} className="flex flex-wrap items-baseline justify-between gap-2 p-4">
                    <Link href={`/incident/${incident.id}`} className="font-medium hover:text-accent">{incident.title}</Link>
                    <span className="text-xs text-subtle" suppressHydrationWarning>{readAt ? timeAgo(readAt.toISOString()) : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Concepts you’ve met</h2>
            <p className="mt-1 text-xs text-muted">From the stories you’ve read. Open one to review it.</p>
            {concepts.length === 0 ? (
              <p className="mt-3 text-sm text-subtle">Read a few stories to see your concepts here.</p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {concepts.slice(0, 40).map(({ term, count }) => (
                  <li key={term.slug}>
                    <Link href={`/learn/${term.slug}`} className="chip hover:border-line-strong">
                      {term.term} <span className="tabular font-mono text-subtle">{count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
