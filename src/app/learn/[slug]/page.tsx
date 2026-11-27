import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, Lightbulb } from 'lucide-react';
import { AddFlashcardButton } from '@/components/learn/AddFlashcardButton';
import { SeverityBadge } from '@/components/SeverityBadge';
import { CATEGORY_LABELS, findTerm, GLOSSARY } from '@/knowledge/glossary';
import { parseSeverity, prisma } from '@/lib/db';
import { timeAgo } from '@/lib/format';
import { isOwner, readingLevel } from '@/lib/owner';

export const dynamic = 'force-dynamic';

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const term = findTerm(params.slug);
  return term ? { title: `${term.term} — CyberPulse`, description: term.short } : { title: 'Not found — CyberPulse' };
}

export default async function ConceptPage({ params }: { params: { slug: string } }) {
  const term = findTerm(params.slug);
  if (!term) notFound();
  const level = readingLevel();
  const owner = isOwner();
  const inDeck = owner ? Boolean(await prisma.flashcard.findUnique({ where: { conceptSlug: term.slug }, select: { conceptSlug: true } })) : false;

  const stories = await prisma.incidentConcept
    .findMany({
      where: { conceptSlug: term.slug },
      orderBy: { incident: { publishedAt: 'desc' } },
      take: 12,
      select: {
        evidence: true,
        incident: { select: { id: true, title: true, source: true, publishedAt: true, severity: true, riskScore: true } },
      },
    })
    .catch(() => []);

  const related = term.related.map((slug) => findTerm(slug)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  const usedBy = GLOSSARY.filter((t) => t.related.includes(term.slug) && !term.related.includes(t.slug)).slice(0, 6);

  return (
    <main className="mx-auto max-w-4xl px-4 pt-10 sm:px-6">
      <Link href="/glossary" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Glossary
      </Link>
      <p className="eyebrow mt-6">
        {CATEGORY_LABELS[term.category]} · {term.level}
      </p>
      <h1 className="mt-2 font-display text-5xl font-extrabold leading-tight tracking-tight">{term.term}</h1>
      <p className="mt-4 text-xl leading-relaxed text-fg text-pretty">{term.short}</p>
      <div className="mt-4">
        <AddFlashcardButton slug={term.slug} isOwner={owner} inDeck={inDeck} />
      </div>

      {term.analogy && (
        <p className="mt-6 flex gap-3 rounded-2xl bg-accent/10 p-4 text-[15px]">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
          <span>
            <span className="font-semibold">Think of it like this:</span> {term.analogy}
          </span>
        </p>
      )}

      <section className="mt-8">
        <h2 className="font-display text-xl font-semibold">{level === 'beginner' ? 'A bit deeper' : 'In more detail'}</h2>
        <p className="mt-2 leading-relaxed text-muted">{term.detail}</p>
        {term.attack && (
          <a
            href={`https://attack.mitre.org/techniques/${term.attack.id.replace('.', '/')}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="chip mt-4 hover:border-line-strong"
          >
            MITRE ATT&CK <span className="font-mono">{term.attack.id}</span> {term.attack.name} <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </section>

      {(related.length > 0 || usedBy.length > 0) && (
        <section className="mt-8">
          <h2 className="font-display text-xl font-semibold">Related concepts</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {[...related, ...usedBy].map((t) => (
              <li key={t.slug}>
                <Link href={`/learn/${t.slug}`} className="chip hover:border-line-strong">{t.term}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">In the news</h2>
        <p className="mt-1 text-sm text-muted">Recent stories that mention {term.term.toLowerCase()}, with the sentence where it appears.</p>
        {stories.length === 0 ? (
          <p className="mt-4 text-sm text-subtle">No stories mention this yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {stories.map(({ evidence, incident }) => (
              <li key={incident.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={parseSeverity(incident.severity) ?? null} score={incident.riskScore} />
                  <span className="text-xs text-subtle">
                    {incident.source} · <span suppressHydrationWarning>{timeAgo(incident.publishedAt.toISOString())}</span>
                  </span>
                </div>
                <Link href={`/incident/${incident.id}`} className="mt-2 block font-display text-lg font-semibold leading-snug hover:text-accent">
                  {incident.title}
                </Link>
                {evidence && <p className="mt-2 text-sm italic text-muted">“{(evidence.length > 260 ? `${evidence.slice(0, 260)}…` : evidence).replace(/^["“”']+|["“”']+$/g, '')}”</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
