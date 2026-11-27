import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ReviewSession, type ReviewCard } from '@/components/learn/ReviewSession';
import { CATEGORY_LABELS, findTerm } from '@/knowledge/glossary';
import { prisma } from '@/lib/db';
import { isOwner } from '@/lib/owner';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Review — CyberPulse' };

export default async function ReviewPage() {
  if (!isOwner()) redirect('/login?next=/learn/review');

  const due = await prisma.flashcard.findMany({ where: { dueAt: { lte: new Date() } }, orderBy: { dueAt: 'asc' }, take: 40 });
  const examples = await prisma.incidentConcept.findMany({
    where: { conceptSlug: { in: due.map((c) => c.conceptSlug) }, evidence: { not: null } },
    orderBy: { incident: { publishedAt: 'desc' } },
    distinct: ['conceptSlug'],
    select: { conceptSlug: true, evidence: true },
  });
  const exampleBySlug = new Map(examples.map((e) => [e.conceptSlug, e.evidence]));

  const cards: ReviewCard[] = due.flatMap((card) => {
    const term = findTerm(card.conceptSlug);
    if (!term) return [];
    const example = exampleBySlug.get(card.conceptSlug) ?? null;
    return [
      {
        slug: term.slug,
        term: term.term,
        category: CATEGORY_LABELS[term.category],
        short: term.short,
        detail: term.detail,
        analogy: term.analogy ?? null,
        example: example ? (example.length > 220 ? `${example.slice(0, 220)}…` : example).replace(/^["“”']+|["“”']+$/g, '') : null,
        ease: card.ease,
        intervalDays: card.intervalDays,
        repetitions: card.repetitions,
        lapses: card.lapses,
      },
    ];
  });

  return (
    <main className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Learn
      </Link>
      <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight">Review</h1>
      <p className="mt-2 text-muted">Try to explain each term in your own words before revealing the answer. Be honest with the grade — it decides when you see the card again.</p>
      <div className="mt-8">
        <ReviewSession cards={cards} />
      </div>
    </main>
  );
}
