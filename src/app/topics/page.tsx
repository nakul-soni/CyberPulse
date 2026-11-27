import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ATTACK_EXPLAINERS } from '@/knowledge/attack-types';
import { prisma } from '@/lib/db';
import { INCIDENT_TYPE_LABELS, type IncidentType } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Topics — CyberPulse', description: 'Learn cyber security topic by topic, from fundamentals to this month’s real incidents.' };

export default async function TopicsPage() {
  const since = new Date(Date.now() - 30 * 86400000);
  const counts = await prisma.incident
    .groupBy({ by: ['attackType'], where: { publishedAt: { gte: since } }, _count: { _all: true } })
    .catch(() => [] as Array<{ attackType: string | null; _count: { _all: number } }>);
  const countByLabel = new Map(counts.map((c) => [c.attackType, c._count._all]));
  const topics = (Object.keys(ATTACK_EXPLAINERS) as IncidentType[]).filter((t) => t !== 'other');

  return (
    <main className="mx-auto max-w-page px-4 pt-10 sm:px-6">
      <p className="eyebrow">Learn</p>
      <h1 className="mt-1 font-display text-5xl font-extrabold tracking-tight">Topics</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">Study one area at a time: how the attack works, how it’s stopped, the key terms, and the latest real incidents.</p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {topics.map((type) => {
          const explainer = ATTACK_EXPLAINERS[type];
          const count = countByLabel.get(INCIDENT_TYPE_LABELS[type]) ?? 0;
          return (
            <li key={type}>
              <Link href={`/topics/${type}`} className="card group flex h-full flex-col p-5 transition-colors hover:border-line-strong">
                <span className="font-display text-xl font-bold tracking-tight group-hover:text-accent">{explainer.title}</span>
                <span className="mt-2 text-sm text-muted">{explainer.oneLiner}</span>
                <span className="mt-auto flex items-center justify-between pt-4 text-xs text-subtle">
                  <span>{count} {count === 1 ? 'story' : 'stories'} in the last 30 days</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
