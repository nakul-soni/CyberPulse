import Link from 'next/link';
import { ArrowRight, Brain, CheckCircle2, Flame, Layers, Target } from 'lucide-react';
import { cn } from '@/components/SeverityBadge';
import { ATTACK_EXPLAINERS } from '@/knowledge/attack-types';
import { findTerm, GLOSSARY } from '@/knowledge/glossary';
import { prisma } from '@/lib/db';
import { isOwner } from '@/lib/owner';
import { MATURE_INTERVAL_DAYS } from '@/lib/spaced-repetition';
import { INCIDENT_TYPE_LABELS, type IncidentType } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Learn — CyberPulse' };

const DAY = 86400000;

function streakDays(dates: Date[], now = new Date()): number {
  const days = new Set(dates.map((d) => d.toISOString().slice(0, 10)));
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setTime(cursor.getTime() - DAY);
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setTime(cursor.getTime() - DAY);
  }
  return streak;
}

function PublicIntro() {
  return (
    <main className="mx-auto max-w-3xl px-4 pt-14 sm:px-6">
      <p className="eyebrow">Learn</p>
      <h1 className="mt-2 font-display text-5xl font-extrabold tracking-tight">Turn the news into knowledge</h1>
      <p className="mt-4 text-lg text-muted">
        Every story you read adds its concepts to a flashcard deck. Short daily reviews, spaced out over time, move them into long-term memory. Quizzes on each story show what stuck.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/login?next=/learn" className="rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-bg hover:opacity-85">Sign in to start</Link>
        <Link href="/topics" className="rounded-full border border-line px-5 py-2.5 text-sm font-medium hover:border-line-strong">Browse topics</Link>
        <Link href="/glossary" className="rounded-full border border-line px-5 py-2.5 text-sm font-medium hover:border-line-strong">Glossary</Link>
      </div>
    </main>
  );
}

export default async function LearnPage() {
  if (!isOwner()) return <PublicIntro />;
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * DAY);

  const [cards, dueNow, dueWeek, quiz, wrong, reads] = await Promise.all([
    prisma.flashcard.findMany({ select: { conceptSlug: true, intervalDays: true, lapses: true } }),
    prisma.flashcard.count({ where: { dueAt: { lte: now } } }),
    prisma.flashcard.count({ where: { dueAt: { gt: now, lte: new Date(now.getTime() + 7 * DAY) } } }),
    prisma.quizAttempt.groupBy({ by: ['correct'], where: { answeredAt: { gte: since30 } }, _count: { _all: true } }),
    prisma.quizAttempt.groupBy({ by: ['conceptSlug'], where: { correct: false, conceptSlug: { not: null }, answeredAt: { gte: since30 } }, _count: { _all: true } }),
    prisma.readingLog.findMany({ where: { readAt: { not: null } }, select: { readAt: true, incidentId: true, incident: { select: { attackType: true } } } }),
  ]);

  const readIds = reads.map((r) => r.incidentId);
  const seenConcepts = new Set<string>(cards.map((c) => c.conceptSlug));
  if (readIds.length) {
    const rows = await prisma.incidentConcept.findMany({ where: { incidentId: { in: readIds } }, select: { conceptSlug: true }, distinct: ['conceptSlug'] });
    rows.forEach((r) => seenConcepts.add(r.conceptSlug));
  }

  const correct = quiz.find((q) => q.correct)?._count._all ?? 0;
  const answered = quiz.reduce((sum, q) => sum + q._count._all, 0);
  const mature = cards.filter((c) => c.intervalDays >= MATURE_INTERVAL_DAYS).length;
  const streak = streakDays(reads.map((r) => r.readAt as Date));

  const weakScores = new Map<string, number>();
  cards.forEach((c) => c.lapses >= 2 && weakScores.set(c.conceptSlug, c.lapses));
  wrong.forEach((w) => w.conceptSlug && weakScores.set(w.conceptSlug, (weakScores.get(w.conceptSlug) ?? 0) + w._count._all));
  const weak = Array.from(weakScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([slug]) => findTerm(slug))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .slice(0, 8);

  const techniques = GLOSSARY.filter((t) => t.attack);
  const covered = techniques.filter((t) => seenConcepts.has(t.slug)).length;

  const readByLabel = new Map<string, number>();
  reads.forEach((r) => r.incident.attackType && readByLabel.set(r.incident.attackType, (readByLabel.get(r.incident.attackType) ?? 0) + 1));
  const topics = (Object.keys(ATTACK_EXPLAINERS) as IncidentType[]).filter((t) => t !== 'other');

  const stats = [
    { label: 'Due now', value: dueNow, icon: Layers },
    { label: 'Concepts mastered', value: mature, icon: Brain },
    { label: 'Quiz accuracy (30d)', value: answered ? `${Math.round((correct / answered) * 100)}%` : '—', icon: Target },
    { label: 'Reading streak', value: `${streak} day${streak === 1 ? '' : 's'}`, icon: Flame },
  ];

  return (
    <main className="mx-auto max-w-page px-4 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your learning</p>
          <h1 className="mt-1 font-display text-5xl font-extrabold tracking-tight">Learn</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/me" className="rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-line-strong">My reading</Link>
          <Link href="/recap" className="rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-line-strong">Weekly recap</Link>
        </div>
      </div>

      <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-accent/30 bg-accent/[0.07] p-6">
        <div>
          <h2 className="font-display text-2xl font-bold">{dueNow > 0 ? `${dueNow} card${dueNow === 1 ? '' : 's'} to review` : 'You’re all caught up'}</h2>
          <p className="mt-1 text-sm text-muted">
            {cards.length} concepts in your deck · {dueWeek} more due this week. {cards.length === 0 && 'Mark stories as read to add their concepts.'}
          </p>
        </div>
        <Link
          href="/learn/review"
          className={cn('inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold', dueNow > 0 ? 'bg-fg text-bg hover:opacity-85' : 'border border-line text-muted')}
        >
          {dueNow > 0 ? 'Start review' : 'Open review'} <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      <ul className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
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
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-bold tracking-tight">MITRE ATT&CK coverage</h2>
              <span className="text-sm text-muted">
                {covered} of {techniques.length} techniques met
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">Techniques behind the concepts in stories you’ve read or cards you study. Grey ones are gaps worth exploring.</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {techniques.map((t) => {
                const seen = seenConcepts.has(t.slug);
                return (
                  <li key={t.slug}>
                    <Link
                      href={`/learn/${t.slug}`}
                      className={cn('flex h-full items-start gap-3 rounded-xl border p-3 text-sm transition-colors', seen ? 'border-accent/40 bg-accent/[0.08] hover:bg-accent/15' : 'border-dashed border-line text-muted hover:border-line-strong')}
                    >
                      {seen ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-label="Covered" /> : <span className="mt-1 h-3 w-3 shrink-0 rounded-full border border-line-strong" aria-label="Not yet covered" />}
                      <span>
                        <span className="block font-mono text-[11px] text-subtle">{t.attack?.id}</span>
                        <span className={seen ? 'font-semibold text-fg' : ''}>{t.attack?.name}</span>
                        <span className="block text-xs text-subtle">via {t.term}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl font-bold tracking-tight">Topics you’ve read about</h2>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {topics.map((type) => {
                const count = readByLabel.get(INCIDENT_TYPE_LABELS[type]) ?? 0;
                return (
                  <li key={type}>
                    <Link href={`/topics/${type}`} className="flex items-center justify-between rounded-xl border border-line bg-surface p-3 text-sm hover:border-line-strong">
                      <span className="font-medium">{ATTACK_EXPLAINERS[type].title}</span>
                      <span className={cn('tabular font-mono text-xs', count ? 'text-fg' : 'text-subtle')}>{count} read</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Needs more practice</h2>
            <p className="mt-1 text-xs text-muted">Concepts you’ve forgotten in review or missed in quizzes.</p>
            {weak.length === 0 ? (
              <p className="mt-3 text-sm text-subtle">Nothing yet — keep reviewing and quizzing.</p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {weak.map((t) => (
                  <li key={t.slug}>
                    <Link href={`/learn/${t.slug}`} className="chip hover:border-line-strong">{t.term}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card p-5 text-sm text-muted">
            <h2 className="font-display text-lg font-semibold text-fg">How this works</h2>
            <ul className="mt-2 space-y-1.5">
              <li>Marking a story read adds its concepts to your deck.</li>
              <li>Missing a quiz question puts that concept back in review.</li>
              <li>Reviews space out (1 day → 3 days → weeks) as you remember; a concept is “mastered” at {MATURE_INTERVAL_DAYS}+ days.</li>
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
