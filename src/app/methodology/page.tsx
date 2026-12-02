import type { Metadata } from 'next';
import Link from 'next/link';
import { BadgeCheck, Database, FileSearch, Gauge, Newspaper, ShieldAlert } from 'lucide-react';
import { RSS_SOURCES } from '@/agents/news-ingestion-agent';
import { cn } from '@/components/SeverityBadge';
import { SEVERITY_STYLE } from '@/lib/severity';

export const metadata: Metadata = {
  title: 'How it works — CyberPulse',
  description: 'How CyberPulse collects cyber news, summarizes it from the article\u2019s own sentences without AI, teaches the concepts behind it, and rates severity from official data.',
};

const STEPS = [
  {
    icon: Newspaper,
    title: 'Collect',
    body: `Every three hours we read the RSS feeds of ${RSS_SOURCES.filter((s) => s.enabled).length} sources (security newsrooms, vendor research teams and CISA's official advisories), drop duplicates, and fetch the full article text where the publisher allows it (we respect robots.txt).`,
  },
  {
    icon: Database,
    title: 'Look up official data',
    body: 'CVE IDs in each story are checked against NVD for CVSS scores, the official CVE.org record for the vendor\u2019s own score and CISA\u2019s SSVC assessment (exploited? automatable? how much control?), the CISA Known Exploited Vulnerabilities catalog for confirmed real-world attacks, and FIRST EPSS for the chance of exploitation in the next 30 days.',
  },
  {
    icon: ShieldAlert,
    title: 'Add breach and ransomware trackers',
    body: 'Data-breach stories are matched to Have I Been Pwned\u2019s verified breach records (account counts and data types). Ransomware leak-site claims come from ransomware.live and are always labelled as the criminals\u2019 own claims. The same event reported by several outlets is grouped, so you see it once with every source listed.',
  },
  {
    icon: FileSearch,
    title: 'Summarize without AI',
    body: 'Fixed rules pick the article\u2019s 3 most important sentences (by position, overlap with the headline and key security words) and find facts such as exploitation, people affected, money involved, data exposed and fixes. Every fact keeps the exact sentence it came from. Nothing is rewritten, so nothing can be invented.',
  },
  {
    icon: BadgeCheck,
    title: 'Teach the concepts',
    body: 'Each story is linked to the glossary terms it mentions and to a hand-written lesson about its attack type, with an analogy, how the attack works and how it is stopped. Lessons are general explanations, clearly labelled, never claims about the specific incident.',
  },
  {
    icon: Gauge,
    title: 'Rate from evidence',
    body: 'Severity is computed from the verified signals only. If there is no evidence, the story stays Unrated rather than getting a guess.',
  },
];

const SIGNALS: Array<{ signal: string; source: string; points: string }> = [
  { signal: 'CVE is exploited in the wild and used by ransomware, or is critical (CVSS 9+) and exploited', source: 'CISA KEV + NVD', points: '99' },
  { signal: 'Article reports disruption to hospitals, utilities or other essential services', source: 'Article sentence', points: '92' },
  { signal: 'Active exploitation reported for a CVSS 9+ vulnerability', source: 'Article sentence + NVD', points: '92' },
  { signal: 'CVE confirmed exploited in the wild', source: 'CISA KEV', points: '85' },
  { signal: 'CISA assesses the CVE as actively exploited (giving total control / otherwise), when it isn\u2019t in KEV yet', source: 'CISA SSVC', points: '90 / 85' },
  { signal: 'CVSS base score (the vendor\u2019s score from the CVE record until NVD scores it)', source: 'NVD or CVE.org', points: 'score × 10' },
  { signal: 'Article reports active exploitation', source: 'Article sentence', points: '80' },
  { signal: '10M+ / 1M+ / 100K+ people or records affected', source: 'Article sentence', points: '88 / 78 / 65' },
  { signal: '$100M+ / $10M+ / $1M+ stolen, lost or demanded in ransom (fines count at most 50)', source: 'Article sentence', points: '90 / 80 / 70' },
  { signal: 'Exploit chance ≥ 50% / ≥ 10% in 30 days', source: 'FIRST EPSS', points: '75 / 55' },
  { signal: 'CISA notes public proof-of-concept exploit code', source: 'CISA SSVC', points: '55' },
  { signal: 'Sensitive data exposed (credentials, financial, health, government ID)', source: 'Article sentence', points: '72' },
  { signal: 'Ransomware attack reported', source: 'Article sentence', points: '70' },
  { signal: 'Patch released, no exploitation reported', source: 'Article sentence', points: '30' },
  { signal: 'Arrests, policy or research news with no direct threat', source: 'Article', points: '15' },
];

const TIERS = [
  { key: 'Critical' as const, range: '90–100' },
  { key: 'High' as const, range: '70–89' },
  { key: 'Medium' as const, range: '40–69' },
  { key: 'Low' as const, range: '0–39' },
];

export default function MethodologyPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 pt-12 sm:px-6">
      <p className="eyebrow">Methodology</p>
      <h1 className="mt-2 font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-balance sm:text-6xl">
        News you can learn from.
      </h1>
      <p className="mt-5 max-w-2xl text-xl leading-relaxed text-muted">
        CyberPulse turns daily cyber news into lessons, without AI and without making things up. Here’s exactly how a story gets from a newsroom to this site, and what happens when something isn’t known.
      </p>

      <ol className="mt-12 grid gap-4 sm:grid-cols-2">
        {STEPS.map((step, i) => (
          <li key={step.title} className={cn('card p-5', i === STEPS.length - 1 && 'sm:col-span-2')}>
            <div className="flex items-center gap-3">
              <span className="tabular flex h-8 w-8 items-center justify-center rounded-full bg-fg font-mono text-sm font-bold text-bg">{i + 1}</span>
              <step.icon className="h-5 w-5 text-accent" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">{step.title}</h2>
            </div>
            <p className="mt-3 text-muted">{step.body}</p>
          </li>
        ))}
      </ol>

      <section id="scoring" className="mt-16 scroll-mt-24">
        <h2 className="font-display text-3xl font-bold tracking-tight">How severity is scored</h2>
        <p className="mt-3 text-muted">
          Each verified signal is worth points. The story’s score is its <strong className="text-fg">strongest</strong> signal. Signals don’t add up, so ten minor issues never become one critical one. Every story page lists the signals behind its rating.
        </p>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-surface-2 text-xs text-subtle">
              <tr>
                <th className="px-4 py-3 font-medium">Signal</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 text-right font-medium">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-surface">
              {SIGNALS.map((s) => (
                <tr key={s.signal}>
                  <td className="px-4 py-3 text-fg">{s.signal}</td>
                  <td className="px-4 py-3 text-muted">{s.source}</td>
                  <td className="tabular whitespace-nowrap px-4 py-3 text-right font-mono">{s.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TIERS.map((t) => (
            <li key={t.key} className={cn('rounded-xl border p-4', SEVERITY_STYLE[t.key].soft)}>
              <span className="flex items-center gap-2 font-semibold">
                <span className={cn('h-2.5 w-2.5 rounded-full', SEVERITY_STYLE[t.key].dot)} aria-hidden="true" />
                {t.key}
              </span>
              <span className="tabular mt-1 block font-mono text-sm text-muted">{t.range}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="threat-level" className="mt-16 scroll-mt-24">
        <h2 className="font-display text-3xl font-bold tracking-tight">The daily threat level</h2>
        <p className="mt-3 text-muted">Calculated from verified ratings of stories published in the last 24 hours:</p>
        <dl className="mt-5 divide-y divide-line rounded-2xl border border-line bg-surface">
          {[
            ['Critical', 'Two or more critical stories'],
            ['High', 'One critical story, or three or more high stories'],
            ['Elevated', 'At least one high story, or a CVE in the news that CISA confirms is exploited'],
            ['Guarded', 'None of the above'],
          ].map(([level, rule]) => (
            <div key={level} className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:gap-6">
              <dt className="w-28 shrink-0 font-semibold">{level}</dt>
              <dd className="text-muted">{rule}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-16">
        <h2 className="font-display text-3xl font-bold tracking-tight">Limits we want you to know</h2>
        <ul className="mt-5 space-y-3 text-muted">
          <li className="flex gap-3"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-subtle" aria-hidden="true" />A sentence shows what the article said, not that the article is right. Every fact links back to the original so you can judge.</li>
          <li className="flex gap-3"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-subtle" aria-hidden="true" />Some publishers block automated reading. For those stories we only see a short excerpt, so fewer facts can be confirmed. The page tells you when this happens.</li>
          <li className="flex gap-3"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-subtle" aria-hidden="true" />Rules can miss facts written in unusual ways, and can occasionally pick up a sentence out of context. Missing facts show as “Not mentioned”; the sentence behind every fact is one click away.</li>
          <li className="flex gap-3"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-subtle" aria-hidden="true" />Breach records and leak-site claims are matched to a story by the organisation’s name in the headline and the dates. A match is shown with how it was made, so you can check it is the same event.</li>
          <li className="flex gap-3"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-subtle" aria-hidden="true" />Grouping the same event across outlets compares headlines, dates and CVE IDs. It is tuned to rather miss a match than merge different events.</li>
          <li className="flex gap-3"><ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-subtle" aria-hidden="true" />This is a news digest, not an advisory. Always follow your vendor’s guidance for patching.</li>
        </ul>
        <Link href="/" className="mt-10 inline-flex items-center rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-bg hover:opacity-85">
          Back to today’s briefing
        </Link>
      </section>
    </main>
  );
}
