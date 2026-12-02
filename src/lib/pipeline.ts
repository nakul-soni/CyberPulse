import { parseHTML } from 'linkedom';
import { ArticleExtractionAgent, cleanText } from '../agents/article-extraction-agent';
import { BreachIntelAgent } from '../agents/breach-intel-agent';
import { ConceptTaggerAgent } from '../agents/concept-tagger-agent';
import { DeduplicationAgent } from '../agents/deduplication-agent';
import { NewsIngestionAgent, RSS_SOURCES } from '../agents/news-ingestion-agent';
import { RansomwareIntelAgent } from '../agents/ransomware-intel-agent';
import { RiskSeverityAgent } from '../agents/risk-severity-agent';
import { StoryAnalysisAgent } from '../agents/story-analysis-agent';
import { extractCveIds, VulnerabilityIntelAgent } from '../agents/vulnerability-intel-agent';
import { Prisma } from '../generated/prisma/client';
import { prisma, toVulnerabilityDto, withAdvisoryLock } from './db';
import { mapLimit, sleep } from './http';
import { groupStories } from './story-grouping';
import { recordSync, syncDue } from './sync-state';
import type { StoryAnalysis } from './types';
import { ANALYSIS_VERSION, INCIDENT_TYPE_LABELS } from './types';

const env = (name: string, fallback: number): number => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const CONFIG = {
  articleFetchLimit: env('ARTICLE_FETCH_LIMIT', 150),
  articleHostDelayMs: env('ARTICLE_HOST_DELAY_MS', 2000),
  analysisBatchLimit: env('ANALYSIS_BATCH_LIMIT', 5000),
  nvdMaxPerRun: env('NVD_MAX_PER_RUN', process.env.NVD_API_KEY ? 200 : 30),
  cveRecordMaxPerRun: env('CVE_RECORD_MAX_PER_RUN', 400),
  rescoreDays: env('RESCORE_DAYS', 30),
  ingestMaxAgeDays: env('INGEST_MAX_AGE_DAYS', 30),
  backfillDays: env('BACKFILL_DAYS', 14),
};

const DAY = 24 * 3600 * 1000;
const PIPELINE_LOCK_ID = 7400142;

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export interface IngestionStats {
  fetched: number;
  inserted: number;
  duplicates: number;
  failed: number;
}

export async function ingestFeeds(sourceName = 'scheduled', forceBackfill = false): Promise<IngestionStats> {
  const log = await prisma.ingestionLog.create({ data: { sourceName, status: 'running' }, select: { id: true } });
  const stats: IngestionStats = { fetched: 0, inserted: 0, duplicates: 0, failed: 0 };
  try {
    const counts = await prisma.incident.groupBy({ by: ['source'], _count: { _all: true } });
    const known = new Map(counts.map((c) => [c.source, c._count._all]));
    const backfillSources = new Set(
      RSS_SOURCES.filter((s) => s.paged && (forceBackfill || (known.get(s.name) ?? 0) < 3)).map((s) => s.name)
    );
    if (backfillSources.size) console.log(`ℹ️ Backfilling ${CONFIG.backfillDays} days for: ${Array.from(backfillSources).join(', ')}`);
    const items = await new NewsIngestionAgent().fetchAllFeeds({
      maxAgeDays: CONFIG.ingestMaxAgeDays,
      backfillSources,
      backfillDays: CONFIG.backfillDays,
    });
    stats.fetched = items.length;
    const { fresh, duplicates } = await new DeduplicationAgent().filterNew(items);
    const created = await prisma.incident.createMany({
      data: fresh.map((item) => ({
        title: item.title,
        description: item.description ?? null,
        content: item.content ?? null,
        url: item.url,
        source: item.source,
        publishedAt: item.publishedAt,
        contentHash: item.contentHash,
        status: 'pending',
        textStatus: 'pending',
      })),
      skipDuplicates: true,
    });
    stats.inserted = created.count;
    stats.duplicates = duplicates + (fresh.length - created.count);

    await prisma.ingestionLog.update({
      where: { id: log.id },
      data: {
        itemsFetched: stats.fetched,
        itemsNew: stats.inserted,
        itemsDuplicate: stats.duplicates,
        itemsFailed: stats.failed,
        status: 'completed',
        completedAt: new Date(),
      },
    });
    console.log(`✅ Ingestion: fetched ${stats.fetched}, new ${stats.inserted}, duplicates ${stats.duplicates}`);
    return stats;
  } catch (error: unknown) {
    await prisma.ingestionLog
      .update({ where: { id: log.id }, data: { status: 'failed', errorMessage: errorMessage(error), completedAt: new Date() } })
      .catch(() => undefined);
    throw error;
  }
}

function htmlToText(html: string | null): string {
  if (!html) return '';
  if (!/<[a-z][\s\S]*>/i.test(html)) return cleanText(html);
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  return cleanText(document.body?.textContent ?? '');
}

export function excerptText(row: { description: string | null; content: string | null }): string {
  const description = htmlToText(row.description);
  const content = htmlToText(row.content);
  if (!content || content === description) return description;
  if (!description || content.includes(description)) return content;
  return `${description}\n\n${content}`;
}

export async function fetchArticleTexts(): Promise<{ full: number; excerpt: number }> {
  const pending = await prisma.incident.findMany({
    where: { textStatus: 'pending' },
    orderBy: { publishedAt: 'desc' },
    take: CONFIG.articleFetchLimit,
    select: { id: true, url: true, source: true },
  });
  const agent = new ArticleExtractionAgent();
  const counts = { full: 0, excerpt: 0 };

  const byHost = new Map<string, typeof pending>();
  for (const row of pending) {
    const host = (() => {
      try {
        return new URL(row.url).host;
      } catch {
        return row.url;
      }
    })();
    byHost.set(host, [...(byHost.get(host) ?? []), row]);
  }

  await mapLimit(Array.from(byHost.values()), 6, async (rows) => {
    for (const [index, row] of rows.entries()) {
      if (index > 0) await sleep(CONFIG.articleHostDelayMs);
      const result = await agent.extract(row.url);
      if (result.ok) counts.full++;
      else {
        counts.excerpt++;
        console.log(`ℹ️ ${row.source}: using RSS excerpt (${result.reason})`);
      }
      await prisma.incident.update({
        where: { id: row.id },
        data: {
          fullText: result.ok ? result.text : null,
          textStatus: result.ok ? 'full' : 'excerpt',
          textFetchedAt: new Date(),
        },
      });
    }
  });

  console.log(`✅ Article text: ${counts.full} full, ${counts.excerpt} excerpt-only`);
  return counts;
}

export async function scanCves(): Promise<{ scanned: number; linked: number }> {
  const rows = await prisma.incident.findMany({
    where: { cvesScannedAt: null, textStatus: { not: 'pending' } },
    orderBy: { publishedAt: 'desc' },
    take: 500,
    select: { id: true, title: true, description: true, content: true, fullText: true },
  });
  const intel = new VulnerabilityIntelAgent();
  let linked = 0;
  for (const row of rows) {
    const ids = extractCveIds(row.title, row.fullText, row.description, row.content);
    await intel.linkCves(row.id, ids);
    linked += ids.length;
    await prisma.incident.update({ where: { id: row.id }, data: { cvesScannedAt: new Date() } });
  }
  if (rows.length) console.log(`✅ CVE scan: ${rows.length} incidents, ${linked} CVE links`);
  return { scanned: rows.length, linked };
}

export async function enrichVulnerabilities(): Promise<void> {
  const intel = new VulnerabilityIntelAgent();
  const nvd = await intel.refreshNvd(CONFIG.nvdMaxPerRun);
  console.log(`✅ NVD: ${nvd.fetched} updated, ${nvd.notFound} not found, ${nvd.failed} failed`);
  const records = await intel.refreshCveRecords(CONFIG.cveRecordMaxPerRun);
  console.log(`✅ CVE.org records: ${records.fetched} updated (${records.withSsvc} with CISA SSVC), ${records.notFound} not found, ${records.failed} failed`);
  try {
    const kev = await intel.syncKev();
    console.log(`✅ CISA KEV: ${kev.matched} of our CVEs are in the ${kev.catalogSize}-entry catalog`);
  } catch (error: unknown) {
    console.warn(`⚠️ CISA KEV sync failed: ${errorMessage(error)}`);
  }
  const epss = await intel.refreshEpss();
  console.log(`✅ EPSS: ${epss.updated} scores updated`);
}

const analysisSelect = {
  id: true,
  title: true,
  description: true,
  content: true,
  fullText: true,
  textStatus: true,
  vulnerabilities: { select: { vulnerability: { select: { kev: true, epss: true } } } },
} satisfies Prisma.IncidentSelect;

type AnalysisRow = Prisma.IncidentGetPayload<{ select: typeof analysisSelect }>;

const storyAgent = new StoryAnalysisAgent();
const conceptAgent = new ConceptTaggerAgent();

async function analyzeRow(row: AnalysisRow): Promise<void> {
  const useFull = row.textStatus === 'full' && Boolean(row.fullText);
  const text = useFull && row.fullText ? row.fullText : excerptText(row);
  const analysis = storyAgent.analyze({ title: row.title, text, sourceText: useFull ? 'full_article' : 'rss_excerpt' });
  const concepts = conceptAgent.tag({
    title: row.title,
    text,
    incidentType: analysis.incident_type,
    actorSlug: analysis.threat_actor?.slug ?? null,
    hasCves: row.vulnerabilities.length > 0,
    hasKev: row.vulnerabilities.some((v) => v.vulnerability.kev),
    hasEpssSignal: row.vulnerabilities.some((v) => (v.vulnerability.epss ?? 0) >= 0.1),
  });

  await prisma.$transaction([
    prisma.incident.update({
      where: { id: row.id },
      data: {
        analysis: analysis as unknown as Prisma.InputJsonValue,
        analysisVersion: ANALYSIS_VERSION,
        summary: analysis.summary || null,
        attackType: INCIDENT_TYPE_LABELS[analysis.incident_type],
        status: 'analyzed',
        analyzedAt: new Date(),
        analysisError: null,
      },
    }),
    prisma.incidentConcept.deleteMany({ where: { incidentId: row.id } }),
    prisma.incidentConcept.createMany({
      data: concepts.map((c) => ({ incidentId: row.id, conceptSlug: c.slug, evidence: c.evidence })),
      skipDuplicates: true,
    }),
  ]);
}

export async function analyzePending(limit = CONFIG.analysisBatchLimit): Promise<{ analyzed: number; failed: number }> {
  const stats = { analyzed: 0, failed: 0 };
  const rows = await prisma.incident.findMany({
    where: {
      textStatus: { not: 'pending' },
      OR: [{ analysisVersion: null }, { analysisVersion: { lt: ANALYSIS_VERSION } }],
    },
    orderBy: { publishedAt: 'desc' },
    take: limit,
    select: analysisSelect,
  });

  const analyzedIds: string[] = [];
  for (const row of rows) {
    try {
      await analyzeRow(row);
      analyzedIds.push(row.id);
      stats.analyzed++;
    } catch (error: unknown) {
      stats.failed++;
      await prisma.incident
        .update({ where: { id: row.id }, data: { status: 'failed', analysisError: errorMessage(error).slice(0, 1000) } })
        .catch(() => undefined);
      console.error(`❌ Analysis failed for ${row.id}: ${errorMessage(error)}`);
    }
  }
  for (let i = 0; i < analyzedIds.length; i += 200) await scoreIncidents(analyzedIds.slice(i, i + 200));
  console.log(`✅ Summaries & facts: ${stats.analyzed} stories analyzed (no AI), ${stats.failed} failed`);
  return stats;
}

export async function scoreIncidents(ids?: string[]): Promise<number> {
  const rows = await prisma.incident.findMany({
    where: ids
      ? { id: { in: ids } }
      : {
          publishedAt: { gt: new Date(Date.now() - CONFIG.rescoreDays * DAY) },
          OR: [{ analysisVersion: ANALYSIS_VERSION }, { analysis: { equals: Prisma.DbNull } }],
        },
    select: {
      id: true,
      analysis: true,
      analysisVersion: true,
      vulnerabilities: { select: { vulnerability: true } },
    },
  });
  const agent = new RiskSeverityAgent();
  const scorable = rows.filter((r) => r.analysisVersion === ANALYSIS_VERSION || r.analysis === null);

  for (const row of scorable) {
    const analysis = row.analysisVersion === ANALYSIS_VERSION ? (row.analysis as unknown as StoryAnalysis) : null;
    const result = agent.assess(analysis, row.vulnerabilities.map((v) => toVulnerabilityDto(v.vulnerability)));
    await prisma.incident.update({
      where: { id: row.id },
      data: {
        severity: result.severity,
        riskScore: result.riskScore,
        severityFactors: result.factors as unknown as Prisma.InputJsonValue,
        scoredAt: new Date(),
      },
    });
  }
  return scorable.length;
}

export async function reanalyzeIncident(id: string): Promise<'analyzed' | 'not_found'> {
  const row = await prisma.incident.findUnique({ where: { id }, select: analysisSelect });
  if (!row) return 'not_found';
  await analyzeRow(row);
  await scoreIncidents([id]);
  return 'analyzed';
}

export async function queueReanalysis(days?: number): Promise<number> {
  const result = await prisma.incident.updateMany({
    where: days ? { publishedAt: { gt: new Date(Date.now() - days * DAY) } } : {},
    data: { analysisVersion: null, status: 'pending' },
  });
  return result.count;
}

async function runSync(key: string, minHours: number, task: () => Promise<string>): Promise<void> {
  if (!(await syncDue(key, minHours))) return;
  try {
    const detail = await task();
    await recordSync(key, 'ok', detail);
    console.log(`✅ ${key}: ${detail}`);
  } catch (error: unknown) {
    await recordSync(key, 'failed', errorMessage(error)).catch(() => undefined);
    console.warn(`⚠️ ${key} sync failed: ${errorMessage(error)}`);
  }
}

export async function syncExternalIntel(): Promise<void> {
  const breaches = new BreachIntelAgent();
  await runSync('hibp-breaches', 20, async () => `${(await breaches.syncCatalog()).breaches} breaches in the catalog`);
  try {
    const { linked } = await breaches.linkRecentStories();
    console.log(`✅ HIBP: ${linked} story–breach links`);
  } catch (error: unknown) {
    console.warn(`⚠️ HIBP story linking failed: ${errorMessage(error)}`);
  }
  await runSync('ransomware-live', 6, async () => {
    const result = await new RansomwareIntelAgent().syncVictims();
    return `${result.downloaded} leak-site posts read, ${result.stored} new stored, ${result.pruned} pruned`;
  });
}

export async function groupRecentStories(days = CONFIG.rescoreDays): Promise<{ groups: number; grouped: number }> {
  const rows = await prisma.incident.findMany({
    where: { publishedAt: { gte: new Date(Date.now() - days * DAY) } },
    select: {
      id: true,
      title: true,
      source: true,
      publishedAt: true,
      riskScore: true,
      textStatus: true,
      analysis: true,
      vulnerabilities: { select: { cveId: true } },
    },
  });
  const groups = groupStories(
    rows.map((r) => ({
      id: r.id,
      title: r.title,
      source: r.source,
      publishedAt: r.publishedAt,
      riskScore: r.riskScore,
      fullText: r.textStatus === 'full',
      cveIds: r.vulnerabilities.map((v) => v.cveId),
      actorSlug: (r.analysis as { threat_actor?: { slug?: string | null } | null } | null)?.threat_actor?.slug ?? null,
    }))
  );
  await prisma.$transaction([
    prisma.incident.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { clusterId: null, clusterPrimary: true } }),
    ...groups.flatMap((g) => [
      prisma.incident.updateMany({ where: { id: { in: g.memberIds } }, data: { clusterId: g.primaryId, clusterPrimary: false } }),
      prisma.incident.update({ where: { id: g.primaryId }, data: { clusterPrimary: true } }),
    ]),
  ]);
  const grouped = groups.reduce((sum, g) => sum + g.memberIds.length, 0);
  console.log(`✅ Story grouping: ${groups.length} events covered by ${grouped} articles`);
  return { groups: groups.length, grouped };
}

export type PipelineStep = 'ingest' | 'text' | 'cves' | 'enrich' | 'analyze' | 'score' | 'intel' | 'group';
export const PIPELINE_STEPS: PipelineStep[] = ['ingest', 'text', 'cves', 'enrich', 'analyze', 'score', 'intel', 'group'];

export async function runPipeline(steps: PipelineStep[] = PIPELINE_STEPS, options: { backfill?: boolean } = {}): Promise<boolean> {
  const wanted = new Set(steps);
  const { acquired } = await withAdvisoryLock(PIPELINE_LOCK_ID, async () => {
    const started = Date.now();
    console.log('🚀 Pipeline started');
    if (wanted.has('ingest')) await ingestFeeds('scheduled', options.backfill);
    if (wanted.has('text')) await fetchArticleTexts();
    if (wanted.has('cves')) await scanCves();
    if (wanted.has('enrich')) await enrichVulnerabilities();
    if (wanted.has('analyze')) await analyzePending();
    if (wanted.has('score')) console.log(`✅ Severity: rescored ${await scoreIncidents()} incidents`);
    if (wanted.has('intel')) await syncExternalIntel();
    if (wanted.has('group')) await groupRecentStories();
    console.log(`🏁 Pipeline finished in ${Math.round((Date.now() - started) / 1000)}s`);
  });
  if (!acquired) console.log('ℹ️ Another pipeline run holds the lock; skipping this run');
  return acquired;
}
