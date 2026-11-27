import Link from 'next/link';
import { CATEGORY_LABELS, GLOSSARY, type GlossaryCategory } from '@/knowledge/glossary';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Glossary — CyberPulse',
  description: 'Cyber security terms explained simply, with analogies and real stories that mention them.',
};

const LEVEL_STYLE = {
  beginner: 'bg-sev-low/10 text-fg',
  intermediate: 'bg-sev-medium/15 text-fg',
  advanced: 'bg-sev-critical/10 text-fg',
} as const;

export default async function GlossaryPage() {
  const counts = await prisma.incidentConcept
    .groupBy({ by: ['conceptSlug'], _count: { _all: true } })
    .catch(() => [] as Array<{ conceptSlug: string; _count: { _all: number } }>);
  const countBySlug = new Map(counts.map((c) => [c.conceptSlug, c._count._all]));
  const categories = Object.keys(CATEGORY_LABELS) as GlossaryCategory[];

  return (
    <main className="mx-auto max-w-page px-4 pt-10 sm:px-6">
      <p className="eyebrow">Learn</p>
      <h1 className="mt-1 font-display text-5xl font-extrabold tracking-tight">Glossary</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        {GLOSSARY.length} security terms explained simply. Each one links to real stories from the news that use it, so you learn from live examples.
      </p>

      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Categories">
        {categories.map((c) => (
          <a key={c} href={`#${c}`} className="chip hover:border-line-strong">{CATEGORY_LABELS[c]}</a>
        ))}
      </nav>

      <div className="mt-10 space-y-12">
        {categories.map((category) => {
          const terms = GLOSSARY.filter((t) => t.category === category).sort((a, b) => a.term.localeCompare(b.term));
          return (
            <section key={category} id={category} className="scroll-mt-24">
              <h2 className="border-b border-line pb-2 font-display text-2xl font-bold tracking-tight">{CATEGORY_LABELS[category]}</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {terms.map((term) => (
                  <li key={term.slug}>
                    <Link href={`/learn/${term.slug}`} className="card flex h-full flex-col p-4 transition-colors hover:border-line-strong">
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-semibold">{term.term}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${LEVEL_STYLE[term.level]}`}>{term.level}</span>
                      </span>
                      <span className="mt-1.5 text-sm text-muted">{term.short}</span>
                      <span className="mt-auto pt-3 text-xs text-subtle">
                        {countBySlug.get(term.slug) ? `${countBySlug.get(term.slug)} stories mention this` : 'No stories yet'}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}
