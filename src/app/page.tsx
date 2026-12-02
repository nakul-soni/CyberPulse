import { AlertTriangle } from 'lucide-react';
import { Feed, type FeedFilters, type FeedRange } from '@/components/home/Feed';
import { AttackMix, ExploitedNow, SourceCoverage, VerifyPromo } from '@/components/home/Rail';
import { ThreatHero } from '@/components/home/ThreatHero';
import { TopStories } from '@/components/home/TopStories';
import { getBriefingSafe } from '@/lib/briefing';
import { LeakSitePanel } from '@/components/IntelPanels';
import { getIncidents, getLeakSiteStats, parseSeverity, type LeakSiteStats } from '@/lib/db';
import type { IncidentListItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] ?? '' : value ?? '');

function readFilters(searchParams: SearchParams): FeedFilters {
  const query = first(searchParams.q).trim().slice(0, 200);
  const rawRange = first(searchParams.range);
  const range: FeedRange = rawRange === '24h' || rawRange === '7d' || rawRange === '30d' || rawRange === 'all' ? rawRange : query ? 'all' : '7d';
  return {
    query,
    range,
    severity: parseSeverity(first(searchParams.severity)) ?? '',
    type: first(searchParams.type).slice(0, 60),
    exploited: first(searchParams.exploited) === '1',
  };
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const filters = readFilters(searchParams);
  const [{ briefing, ok }, feed, leakSites] = await Promise.all([
    getBriefingSafe(),
    getIncidents({
      page: 1,
      limit: 20,
      range: filters.range,
      search: filters.query || undefined,
      severity: filters.severity || undefined,
      attackType: filters.type || undefined,
      exploitedOnly: filters.exploited,
    }).catch((error: unknown) => {
      console.error('❌ Feed query failed:', error instanceof Error ? error.message : error);
      return { incidents: [] as IncidentListItem[], total: 0 };
    }),
    getLeakSiteStats(7).catch((): LeakSiteStats | null => null),
  ]);

  return (
    <main>
      {!ok && (
        <div className="mx-auto mt-6 max-w-page px-4 sm:px-6">
          <p className="flex items-center gap-3 rounded-xl border border-sev-high/40 bg-sev-high/10 px-4 py-3 text-sm text-fg">
            <AlertTriangle className="h-4 w-4 shrink-0 text-sev-high" aria-hidden="true" />
            Live data is temporarily unavailable. Showing what we can; please refresh in a minute.
          </p>
        </div>
      )}
      <ThreatHero briefing={briefing} />
      <TopStories stories={briefing.topStories} />
      <div className="mx-auto mt-14 grid max-w-page gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Feed initial={feed.incidents} initialTotal={feed.total} initialFilters={filters} />
        <aside className="space-y-5 lg:pt-[4.75rem]" aria-label="Threat context">
          <ExploitedNow items={briefing.exploited} />
          {leakSites && <LeakSitePanel stats={leakSites} days={7} />}
          <AttackMix mix={briefing.attackMix} />
          <SourceCoverage sources={briefing.sources} />
          <VerifyPromo />
        </aside>
      </div>
    </main>
  );
}
