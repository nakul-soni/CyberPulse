import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Lightbulb, ShieldCheck, Swords } from 'lucide-react';
import { IncidentRow } from '@/components/home/IncidentRow';
import { LeakSitePanel } from '@/components/IntelPanels';
import { ATTACK_EXPLAINERS } from '@/knowledge/attack-types';
import { findTerm } from '@/knowledge/glossary';
import { findActorBySlug } from '@/knowledge/threat-actors';
import { getIncidents, getLeakSiteStats, type LeakSiteStats } from '@/lib/db';
import { INCIDENT_TYPE_LABELS, type IncidentListItem, type IncidentType } from '@/lib/types';

export const dynamic = 'force-dynamic';

function parseType(value: string): IncidentType | null {
  return value in ATTACK_EXPLAINERS && value !== 'other' ? (value as IncidentType) : null;
}

export function generateMetadata({ params }: { params: { type: string } }): Metadata {
  const type = parseType(params.type);
  return type ? { title: `${ATTACK_EXPLAINERS[type].title} — CyberPulse`, description: ATTACK_EXPLAINERS[type].oneLiner } : { title: 'Topic not found — CyberPulse' };
}

export default async function TopicPage({ params }: { params: { type: string } }) {
  const type = parseType(params.type);
  if (!type) notFound();
  const explainer = ATTACK_EXPLAINERS[type];
  const concepts = explainer.concepts.map((slug) => findTerm(slug)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  const [{ incidents }, leakSites] = await Promise.all([
    getIncidents({ attackType: INCIDENT_TYPE_LABELS[type], range: '30d', limit: 40 }).catch(() => ({ incidents: [] as IncidentListItem[], total: 0 })),
    type === 'ransomware' ? getLeakSiteStats(30, 40).catch((): LeakSiteStats | null => null) : Promise.resolve(null),
  ]);
  const knownGangs = (leakSites?.topGroups ?? [])
    .map((g) => ({ ...g, actor: g.actorSlug ? findActorBySlug(g.actorSlug) : undefined }))
    .filter((g): g is typeof g & { actor: NonNullable<typeof g.actor> } => Boolean(g.actor))
    .slice(0, 10);
  const ranked = [...incidents].sort((a, b) => (b.riskScore ?? -1) - (a.riskScore ?? -1) || b.publishedAt.localeCompare(a.publishedAt)).slice(0, 10);

  return (
    <main className="mx-auto max-w-page px-4 pt-10 sm:px-6">
      <Link href="/topics" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Topics
      </Link>
      <h1 className="mt-4 font-display text-5xl font-extrabold tracking-tight">{explainer.title}</h1>
      <p className="mt-3 max-w-3xl text-xl leading-relaxed text-muted">{explainer.oneLiner}</p>
      <p className="mt-6 flex max-w-3xl gap-3 rounded-2xl bg-accent/10 p-4">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
        <span>
          <span className="font-semibold">Think of it like this:</span> {explainer.analogy}
        </span>
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-10">
          <section className="grid gap-6 md:grid-cols-2">
            <div className="card p-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <Swords className="h-5 w-5 text-subtle" aria-hidden="true" /> {explainer.stepsTitle}
              </h2>
              <ol className="mt-4 space-y-3">
                {explainer.steps.map((step, i) => (
                  <li key={i} className="flex gap-3 text-sm text-muted">
                    <span className="tabular flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 font-mono text-[11px] font-bold text-fg">{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
            <div className="card p-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
                <ShieldCheck className="h-5 w-5 text-subtle" aria-hidden="true" /> How it’s stopped
              </h2>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-subtle">For you</p>
              <ul className="mt-1.5 space-y-1.5 text-sm text-muted">
                {explainer.defendYou.map((d, i) => <li key={i}>• {d}</li>)}
              </ul>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-subtle">For organizations</p>
              <ul className="mt-1.5 space-y-1.5 text-sm text-muted">
                {explainer.defendOrg.map((d, i) => <li key={i}>• {d}</li>)}
              </ul>
            </div>
          </section>

          {knownGangs.length > 0 && (
            <section id="gangs">
              <h2 className="font-display text-2xl font-bold tracking-tight">Gangs active this month</h2>
              <p className="mt-1 text-sm text-muted">Known groups among the busiest on leak sites in the last 30 days, with what they’re known for.</p>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {knownGangs.map((g) => (
                  <li key={g.actor.slug} id={`group-${g.actor.slug}`} className="card scroll-mt-24 p-4">
                    <p className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{g.actor.name}</span>
                      <span className="tabular font-mono text-xs text-subtle">{g.count} claims</span>
                    </p>
                    <p className="mt-1 text-sm text-muted">{g.actor.summary}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="font-display text-2xl font-bold tracking-tight">Real incidents this month</h2>
            <p className="mt-1 text-sm text-muted">The highest-rated {explainer.title.toLowerCase()} stories of the last 30 days. Read one and see the steps above in action.</p>
            {ranked.length === 0 ? (
              <p className="mt-4 text-sm text-subtle">No stories of this type in the last 30 days.</p>
            ) : (
              <div className="mt-3 divide-y divide-line">
                {ranked.map((incident) => <IncidentRow key={incident.id} incident={incident} />)}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          {leakSites && (
            <div id="leak-sites" className="scroll-mt-24">
              <LeakSitePanel stats={leakSites} days={30} detailed />
            </div>
          )}
          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Key concepts</h2>
            <ul className="mt-3 space-y-3">
              {concepts.map((t) => (
                <li key={t.slug}>
                  <Link href={`/learn/${t.slug}`} className="group block">
                    <span className="font-medium group-hover:text-accent">{t.term}</span>
                    <span className="block text-xs text-muted">{t.short}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
