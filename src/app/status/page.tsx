import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { cn } from '@/components/SeverityBadge';
import { RSS_SOURCES } from '@/agents/news-ingestion-agent';
import { prisma } from '@/lib/db';
import { timeAgo } from '@/lib/format';
import { ANALYSIS_VERSION } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pipeline health — CyberPulse' };

const HOUR = 3600000;

interface SourceRow {
  source: string;
  week: bigint;
  latest: Date | null;
  full: bigint;
}

function Check({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className={cn('flex gap-3 rounded-xl border p-4', ok ? 'border-line bg-surface' : 'border-sev-high/40 bg-sev-high/[0.06]')}>
      {ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-sev-low" aria-hidden="true" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sev-high" aria-hidden="true" />}
      <div>
        <p className="font-semibold">{label}</p>
        <p className="text-sm text-muted">{detail}</p>
      </div>
    </li>
  );
}

export default async function StatusPage() {
  const since7 = new Date(Date.now() - 7 * 24 * HOUR);
  const [runs, lastOk, total, analyzed, waitingText, unanalyzed, cves, cvesScored, kevChecked, epssChecked, sources, recordsChecked, ssvcCount, syncs] = await Promise.all([
    prisma.ingestionLog.findMany({ orderBy: { startedAt: 'desc' }, take: 8 }),
    prisma.ingestionLog.findFirst({ where: { status: 'completed' }, orderBy: { completedAt: 'desc' }, select: { completedAt: true } }),
    prisma.incident.count(),
    prisma.incident.count({ where: { analysisVersion: ANALYSIS_VERSION } }),
    prisma.incident.count({ where: { textStatus: 'pending' } }),
    prisma.incident.count({ where: { textStatus: { not: 'pending' }, OR: [{ analysisVersion: null }, { analysisVersion: { lt: ANALYSIS_VERSION } }] } }),
    prisma.vulnerability.count(),
    prisma.vulnerability.count({ where: { cvssScore: { not: null } } }),
    prisma.vulnerability.aggregate({ _max: { kevCheckedAt: true } }),
    prisma.vulnerability.aggregate({ _max: { epssFetchedAt: true } }),
    prisma.$queryRaw<SourceRow[]>`
      SELECT source,
             count(*) FILTER (WHERE published_at >= ${since7}) AS week,
             max(published_at) AS latest,
             count(*) FILTER (WHERE published_at >= ${since7} AND text_status = 'full') AS full
      FROM incidents GROUP BY source`,
    prisma.vulnerability.count({ where: { recordFetchedAt: { not: null } } }),
    prisma.vulnerability.count({ where: { ssvcExploitation: { not: null } } }),
    prisma.syncState.findMany(),
  ]);
  const sync = new Map(syncs.map((s) => [s.key, s]));
  const hibp = sync.get('hibp-breaches');
  const leak = sync.get('ransomware-live');
  const syncOk = (state: typeof hibp, maxHours: number): boolean =>
    Boolean(state && state.status === 'ok' && Date.now() - state.syncedAt.getTime() < maxHours * HOUR);
  const syncDetail = (state: typeof hibp): string =>
    state ? `${state.status === 'ok' ? 'Last synced' : 'Last attempt failed'} ${timeAgo(state.syncedAt.toISOString())}: ${state.detail ?? ''}` : 'Not synced yet.';

  const lastRunAge = lastOk?.completedAt ? Date.now() - lastOk.completedAt.getTime() : Infinity;
  const kevAge = kevChecked._max.kevCheckedAt ? Date.now() - kevChecked._max.kevCheckedAt.getTime() : Infinity;
  const bySource = new Map(sources.map((s) => [s.source, s]));
  const coverage = total ? Math.round((analyzed / total) * 100) : 0;

  return (
    <main className="mx-auto max-w-page px-4 pt-10 sm:px-6">
      <p className="eyebrow">System</p>
      <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight">Pipeline health</h1>
      <p className="mt-2 max-w-2xl text-muted">What the background pipeline has been doing, so problems are visible instead of silent.</p>

      <ul className="mt-8 grid gap-3 md:grid-cols-2">
        <Check
          ok={lastRunAge < 6 * HOUR}
          label="News collection"
          detail={lastOk?.completedAt ? `Last successful run ${timeAgo(lastOk.completedAt.toISOString())}. Runs every 3 hours.` : 'No successful run recorded yet.'}
        />
        <Check
          ok={unanalyzed === 0}
          label="Summaries & facts (no AI)"
          detail={`${analyzed.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} stories analyzed (${coverage}%). ${waitingText} waiting for article text, ${unanalyzed} waiting for analysis.`}
        />
        <Check
          ok={kevAge < 12 * HOUR}
          label="CISA KEV sync"
          detail={kevChecked._max.kevCheckedAt ? `Last checked ${timeAgo(kevChecked._max.kevCheckedAt.toISOString())}.` : 'Never synced.'}
        />
        <Check
          ok={cves === 0 || cvesScored / cves > 0.8}
          label="NVD scores & EPSS"
          detail={`${cvesScored} of ${cves} CVEs have a CVSS score. EPSS ${epssChecked._max.epssFetchedAt ? `updated ${timeAgo(epssChecked._max.epssFetchedAt.toISOString())}` : 'not fetched yet'}.`}
        />
        <Check
          ok={cves === 0 || recordsChecked / cves > 0.8}
          label="CVE.org records & CISA SSVC"
          detail={`${recordsChecked} of ${cves} CVEs checked against the official CVE record; ${ssvcCount} have a CISA SSVC assessment.`}
        />
        <Check ok={syncOk(hibp, 48)} label="Have I Been Pwned breaches" detail={syncDetail(hibp)} />
        <Check ok={syncOk(leak, 24)} label="Ransomware leak sites (ransomware.live)" detail={syncDetail(leak)} />
      </ul>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Sources</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-surface-2 text-xs text-subtle">
              <tr>
                <th className="px-4 py-2.5 font-medium">Source</th>
                <th className="px-4 py-2.5 font-medium">Kind</th>
                <th className="px-4 py-2.5 text-right font-medium">Stories (7d)</th>
                <th className="px-4 py-2.5 text-right font-medium">Full text</th>
                <th className="px-4 py-2.5 text-right font-medium">Latest story</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-surface">
              {RSS_SOURCES.map((s) => {
                const row = bySource.get(s.name);
                const week = Number(row?.week ?? 0);
                const full = Number(row?.full ?? 0);
                const stale = !row?.latest || Date.now() - row.latest.getTime() > 7 * 24 * HOUR;
                return (
                  <tr key={s.name}>
                    <td className="px-4 py-2.5 font-medium">{s.name}</td>
                    <td className="px-4 py-2.5 capitalize text-muted">{s.kind}</td>
                    <td className="tabular px-4 py-2.5 text-right font-mono">{week}</td>
                    <td className="tabular px-4 py-2.5 text-right font-mono text-muted">{week ? `${Math.round((full / week) * 100)}%` : '—'}</td>
                    <td className={cn('px-4 py-2.5 text-right text-xs', stale ? 'font-semibold text-fg' : 'text-subtle')}>
                      {row?.latest ? <span suppressHydrationWarning>{timeAgo(row.latest.toISOString())}</span> : 'never'}
                      {stale && ' ⚠'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-subtle">⚠ = no story in 7 days. Low full-text share means the publisher blocks automated reading; those stories use the RSS excerpt.</p>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Recent collection runs</h2>
        <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface text-sm">
          {runs.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span className="flex items-center gap-2">
                {r.status === 'completed' ? <CheckCircle2 className="h-4 w-4 text-sev-low" /> : <AlertTriangle className="h-4 w-4 text-sev-high" />}
                <span suppressHydrationWarning>{r.startedAt ? timeAgo(r.startedAt.toISOString()) : '—'}</span>
                <span className="text-subtle">({r.sourceName ?? 'run'})</span>
              </span>
              <span className="tabular font-mono text-xs text-muted">
                fetched {r.itemsFetched ?? 0} · new {r.itemsNew ?? 0} · duplicates {r.itemsDuplicate ?? 0}
                {r.errorMessage ? ` · error: ${r.errorMessage.slice(0, 80)}` : ''}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
