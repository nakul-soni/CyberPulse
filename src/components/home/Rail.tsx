import Link from 'next/link';
import { ArrowRight, BadgeCheck, ShieldAlert } from 'lucide-react';
import type { Briefing } from '@/lib/briefing';
import { shortDate } from '@/lib/format';

export function ExploitedNow({ items }: { items: Briefing['exploited'] }) {
  return (
    <section id="exploited" className="card scroll-mt-24 overflow-hidden" aria-labelledby="exploited-title">
      <div className="border-b border-line bg-sev-critical/[0.06] px-5 py-4">
        <h2 id="exploited-title" className="flex items-center gap-2 font-display text-lg font-semibold">
          <ShieldAlert className="h-5 w-5 text-sev-critical" aria-hidden="true" />
          Exploited in the wild
        </h2>
        <p className="mt-1 text-xs text-muted">CVEs from recent stories that CISA confirms attackers are using. Patch these first.</p>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-subtle">No KEV-listed vulnerabilities in the news in the last 14 days.</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((item) => (
            <li key={item.cveId} className="px-5 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <a
                  href={`https://nvd.nist.gov/vuln/detail/${item.cveId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-sm font-semibold text-fg hover:text-accent"
                >
                  {item.cveId}
                </a>
                <span className="flex items-center gap-1.5">
                  {item.ransomware && (
                    <span className="rounded-full bg-sev-critical/10 px-2 py-0.5 text-[10px] font-semibold text-fg">Ransomware</span>
                  )}
                  {item.cvssScore != null && (
                    <span className="tabular rounded-full border border-line px-2 py-0.5 font-mono text-[10px] text-muted">CVSS {item.cvssScore.toFixed(1)}</span>
                  )}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">
                {[item.vendor, item.product].filter(Boolean).join(' ') || item.name || 'Unknown product'}
                {item.dateAdded && <span className="text-subtle"> · added {shortDate(item.dateAdded)}</span>}
              </p>
              {item.story && (
                <Link href={`/incident/${item.story.id}`} className="mt-1 line-clamp-1 text-xs text-accent hover:underline">
                  {item.story.title}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AttackMix({ mix }: { mix: Briefing['attackMix'] }) {
  if (mix.length === 0) return null;
  const max = Math.max(...mix.map((m) => m.count));
  return (
    <section className="card p-5" aria-labelledby="mix-title">
      <h2 id="mix-title" className="font-display text-lg font-semibold">What’s hitting this week</h2>
      <p className="mt-1 text-xs text-muted">Analyzed stories by attack type · last 7 days</p>
      <ul className="mt-4 space-y-3">
        {mix.map((m) => (
          <li key={m.type}>
            <Link href={`/?type=${encodeURIComponent(m.type)}#feed`} className="group block">
              <div className="mb-1 flex items-baseline justify-between text-sm">
                <span className="text-muted group-hover:text-fg">{m.type}</span>
                <span className="tabular font-mono text-xs text-fg">{m.count}</span>
              </div>
              <div className="h-2 rounded-full bg-surface-2">
                <div className="h-2 rounded-full bg-accent transition-[width]" style={{ width: `${Math.max(4, (m.count / max) * 100)}%` }} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SourceCoverage({ sources }: { sources: Briefing['sources'] }) {
  if (sources.length === 0) return null;
  return (
    <section className="card p-5" aria-labelledby="sources-title">
      <h2 id="sources-title" className="font-display text-lg font-semibold">Coverage this week</h2>
      <p className="mt-1 text-xs text-muted">Stories per newsroom, and how many we could read in full</p>
      <table className="mt-4 w-full text-sm">
        <thead className="sr-only">
          <tr><th>Source</th><th>Stories</th><th>Full text</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {sources.map((s) => (
            <tr key={s.source}>
              <td className="py-2 text-muted">{s.source}</td>
              <td className="tabular py-2 text-right font-mono text-fg">{s.count}</td>
              <td className="tabular w-24 py-2 text-right font-mono text-xs text-subtle">
                {s.count ? Math.round((s.fullText / s.count) * 100) : 0}% full
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function VerifyPromo() {
  return (
    <section className="card relative overflow-hidden p-5">
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-accent/10" aria-hidden="true" />
      <BadgeCheck className="h-6 w-6 text-accent" aria-hidden="true" />
      <h2 className="mt-3 font-display text-lg font-semibold">Learn as you read</h2>
      <p className="mt-1 text-sm text-muted">
        Every story is summarized from its own sentences (no AI) and comes with a lesson: concepts, analogies, how the attack works and how it’s stopped.
      </p>
      <Link href="/methodology" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent">
        How it works <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}
