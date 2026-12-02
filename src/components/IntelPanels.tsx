import Link from 'next/link';
import type { ReactNode } from 'react';
import { ExternalLink, Newspaper, Skull, UserX } from 'lucide-react';
import type { LeakSiteStats } from '@/lib/db';
import { shortDate } from '@/lib/format';
import type { BreachDto, CoverageItem, LeakSiteContext } from '@/lib/types';

const REGION = new Intl.DisplayNames(['en'], { type: 'region' });

export function countryName(code: string | null): string | null {
  if (!code) return null;
  try {
    return REGION.of(code) ?? code;
  } catch {
    return code;
  }
}

export function compactCount(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1).replace(/\.0$/, '')} billion`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')} million`;
  return n.toLocaleString('en-US');
}

export function CoverageList({ items, source }: { items: CoverageItem[]; source: string }) {
  const outlets = new Set([source, ...items.map((i) => i.source)]).size;
  return (
    <div>
      <p className="text-sm text-muted">
        {outlets} outlets covered this event. Comparing them is a good habit: details, numbers and attribution often differ between reports.
      </p>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
        {items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <Link href={`/incident/${item.id}`} className="group min-w-0">
              <span className="block text-xs text-subtle">
                <span className="font-semibold text-muted">{item.source}</span> · {shortDate(item.publishedAt)}
              </span>
              <span className="mt-0.5 block text-[15px] font-medium leading-snug group-hover:text-accent">{item.title}</span>
            </Link>
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-1 shrink-0 text-subtle hover:text-accent" aria-label={`Open on ${item.source}`}>
              <ExternalLink className="h-4 w-4" />
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-subtle">Grouped automatically by matching headlines, dates and CVE IDs across outlets.</p>
    </div>
  );
}

export function BreachCard({ breach }: { breach: BreachDto }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{breach.title}</p>
          <p className="text-xs text-subtle">
            {breach.domain && <span className="font-mono">{breach.domain} · </span>}
            {breach.breachDate && <>breached {shortDate(breach.breachDate)} · </>}added to HIBP {shortDate(breach.addedDate)}
          </p>
        </div>
        <span className="tabular rounded-full border border-line bg-bg px-2.5 py-0.5 font-mono text-xs">
          <strong>{compactCount(breach.pwnCount)}</strong> accounts
        </span>
      </div>
      {breach.dataClasses.length > 0 && (
        <div className="mt-3">
          <p className="text-xs text-subtle">Data exposed</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {breach.dataClasses.map((d) => (
              <li key={d} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs">
                {d}
              </li>
            ))}
          </ul>
        </div>
      )}
      {breach.description && <p className="mt-3 line-clamp-4 text-sm text-muted">{breach.description}</p>}
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {breach.isVerified ? <span className="font-semibold text-fg">Verified by HIBP</span> : <span className="text-subtle">Not verified by HIBP</span>}
        <a href={`https://haveibeenpwned.com/Breach/${encodeURIComponent(breach.name)}`} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
          Check if your email is in it ↗
        </a>
      </p>
    </div>
  );
}

export function BreachRecords({ breaches }: { breaches: BreachDto[] }) {
  return (
    <div className="space-y-3">
      {breaches.map((b) => (
        <BreachCard key={b.name} breach={b} />
      ))}
      <p className="text-xs text-subtle">
        Matched to this story by the organisation’s {breaches.some((b) => b.matchedOn === 'domain') ? 'name or domain' : 'name'} in the headline and the breach dates. Breach data from{' '}
        <a href="https://haveibeenpwned.com/" target="_blank" rel="noopener noreferrer" className="link-underline">
          Have I Been Pwned
        </a>
        , licensed{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="link-underline">
          CC BY 4.0
        </a>
        .
      </p>
    </div>
  );
}

export function LeakSiteFacts({ context }: { context: LeakSiteContext }) {
  return (
    <div className="space-y-3">
      {context.claims.map((c) => (
        <div key={`${c.group}-${c.victim}`} className="rounded-xl border border-sev-high/40 bg-sev-high/[0.06] p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <UserX className="h-4 w-4 text-sev-high" aria-hidden="true" />
            {c.actorSlug ? (
              <Link href={`/topics/ransomware#group-${c.actorSlug}`} className="hover:text-accent">
                {c.group}
              </Link>
            ) : (
              c.group
            )}{' '}
            listed “{c.victim}” on its leak site
          </p>
          <p className="mt-1 text-xs text-muted">
            Seen {shortDate(c.discoveredAt)}
            {c.sector && ` · ${c.sector}`}
            {c.country && ` · ${countryName(c.country)}`}
          </p>
        </div>
      ))}
      {context.actorActivity && (
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Skull className="h-4 w-4 text-subtle" aria-hidden="true" /> {context.actorActivity.label} on its leak site
          </p>
          <p className="mt-1 text-sm text-muted">
            <strong className="tabular text-fg">{context.actorActivity.last7d}</strong> new victims claimed in the last 7 days,{' '}
            <strong className="tabular text-fg">{context.actorActivity.last30d}</strong> in the last 30.
          </p>
        </div>
      )}
      <p className="text-xs text-subtle">
        Leak-site posts are the criminals’ own claims, not confirmed by the victims. Collected by{' '}
        <a href="https://www.ransomware.live/" target="_blank" rel="noopener noreferrer" className="link-underline">
          ransomware.live
        </a>
        {context.claims.length > 0 && '; matched to this story by the victim’s name in the headline'}.
      </p>
    </div>
  );
}

function Bars({ rows }: { rows: Array<{ key: string; label: ReactNode; count: number }> }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="truncate text-muted">{r.label}</span>
            <span className="tabular font-mono text-xs">{r.count}</span>
          </div>
          <div className="h-2 rounded-full bg-surface-2">
            <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.max(4, (r.count / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LeakSitePanel({ stats, days, detailed = false }: { stats: LeakSiteStats; days: number; detailed?: boolean }) {
  const total = days === 7 ? stats.total7d : stats.total30d;
  return (
    <section className="card overflow-hidden" aria-labelledby="leak-sites-title">
      <div className="border-b border-line px-5 py-4">
        <h2 id="leak-sites-title" className="flex items-center gap-2 font-display text-lg font-semibold">
          <Skull className="h-5 w-5 text-sev-high" aria-hidden="true" /> Ransomware leak sites
        </h2>
        <p className="mt-1 text-xs text-muted">
          <strong className="tabular text-fg">{total.toLocaleString('en-US')}</strong> victims claimed in the last {days} days. These are the gangs’ own claims, not confirmed by the victims.
        </p>
      </div>
      {stats.topGroups.length === 0 ? (
        <p className="px-5 py-6 text-sm text-subtle">No leak-site data yet. It appears after the next pipeline run.</p>
      ) : (
        <div className="space-y-5 px-5 py-4">
          <div>
            <p className="eyebrow mb-2">Most active gangs</p>
            <Bars
              rows={stats.topGroups.slice(0, 8).map((g) => ({
                key: g.group,
                label: g.actorSlug ? (
                  <Link href={`/topics/ransomware#group-${g.actorSlug}`} className="hover:text-accent">
                    {g.label}
                  </Link>
                ) : (
                  g.label
                ),
                count: g.count,
              }))}
            />
          </div>
          {detailed && stats.topSectors.length > 0 && (
            <div>
              <p className="eyebrow mb-2">Sectors hit</p>
              <Bars rows={stats.topSectors.map((s) => ({ key: s.sector, label: s.sector, count: s.count }))} />
            </div>
          )}
          {detailed && stats.topCountries.length > 0 && (
            <div>
              <p className="eyebrow mb-2">Countries</p>
              <Bars rows={stats.topCountries.map((c) => ({ key: c.country, label: countryName(c.country), count: c.count }))} />
            </div>
          )}
          {detailed && stats.latest.length > 0 && (
            <div>
              <p className="eyebrow mb-2">Latest claims</p>
              <ul className="space-y-2 text-sm">
                {stats.latest.map((v) => (
                  <li key={`${v.group}-${v.victim}-${v.discoveredAt}`} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{v.victim}</span>
                      <span className="block text-xs text-subtle">
                        {v.group}
                        {v.sector && ` · ${v.sector}`}
                        {v.country && ` · ${countryName(v.country)}`}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-subtle">{shortDate(v.discoveredAt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <p className="border-t border-line px-5 py-3 text-xs text-subtle">
        Data:{' '}
        <a href="https://www.ransomware.live/" target="_blank" rel="noopener noreferrer" className="link-underline">
          ransomware.live
        </a>
        {stats.syncedAt && <> · updated {shortDate(stats.syncedAt)}</>}
        {!detailed && (
          <>
            {' · '}
            <Link href="/topics/ransomware#leak-sites" className="link-underline">
              More
            </Link>
          </>
        )}
      </p>
    </section>
  );
}

export function HibpRecent({ breaches, days }: { breaches: Array<Omit<BreachDto, 'matchedOn'>>; days: number }) {
  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
        <Newspaper className="h-5 w-5 text-subtle" aria-hidden="true" /> New in Have I Been Pwned
      </h2>
      <p className="mt-1 text-xs text-muted">Breaches loaded into HIBP in the last {days} days, with their verified account counts.</p>
      {breaches.length === 0 ? (
        <p className="mt-3 text-sm text-subtle">None in this period.</p>
      ) : (
        <ul className="mt-3 space-y-3 text-sm">
          {breaches.map((b) => (
            <li key={b.name}>
              <a href={`https://haveibeenpwned.com/Breach/${encodeURIComponent(b.name)}`} target="_blank" rel="noopener noreferrer" className="flex justify-between gap-2 hover:text-accent">
                <span className="font-medium">{b.title}</span>
                <span className="tabular shrink-0 font-mono text-xs text-muted">{compactCount(b.pwnCount)}</span>
              </a>
              <span className="line-clamp-1 text-xs text-subtle">{b.dataClasses.slice(0, 4).join(', ')}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-subtle">
        Data:{' '}
        <a href="https://haveibeenpwned.com/" target="_blank" rel="noopener noreferrer" className="link-underline">
          Have I Been Pwned
        </a>{' '}
        (CC BY 4.0)
      </p>
    </section>
  );
}
