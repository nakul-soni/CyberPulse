import { PrismaPg } from '@prisma/adapter-pg';
import { Client, PoolConfig } from 'pg';
import { Prisma, PrismaClient } from '../generated/prisma/client';
import type { Vulnerability } from '../generated/prisma/client';
import { actorForGroup, groupLabel, victimMentionedIn } from './leak-site';
import type {
  BreachDto,
  CoverageItem,
  IncidentDetail,
  IncidentListItem,
  IncidentStatus,
  LeakSiteContext,
  Severity,
  StoryAnalysis,
  SeverityFactor,
  TextStatus,
  VulnerabilityDto,
} from './types';
import { SEVERITIES } from './types';

function connectionConfig(): PoolConfig {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url);
  const sslDisabled = process.env.DATABASE_SSL === 'false' || isLocal;
  return {
    connectionString: url,
    ssl: sslDisabled ? false : { rejectUnauthorized: process.env.DATABASE_SSL_STRICT === 'true' },
    max: Number(process.env.DB_POOL_MAX || 10),
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
    application_name: 'cyberpulse',
  };
}

function createClient(): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg(connectionConfig()) });
}

const globalForPrisma = globalThis as unknown as { cyberpulsePrisma?: PrismaClient };

function getClient(): PrismaClient {
  if (!globalForPrisma.cyberpulsePrisma) globalForPrisma.cyberpulsePrisma = createClient();
  return globalForPrisma.cyberpulsePrisma;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient();
    const value = Reflect.get(client, property, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

export async function withAdvisoryLock<T>(lockId: number, fn: () => Promise<T>): Promise<{ acquired: boolean; result?: T }> {
  const client = new Client(connectionConfig());
  await client.connect();
  try {
    const lock = await client.query<{ locked: boolean }>('SELECT pg_try_advisory_lock($1) AS locked', [lockId]);
    if (!lock.rows[0].locked) return { acquired: false };
    try {
      return { acquired: true, result: await fn() };
    } finally {
      await client.query('SELECT pg_advisory_unlock($1)', [lockId]).catch(() => undefined);
    }
  } finally {
    await client.end().catch(() => undefined);
  }
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseSeverity(value: string | null | undefined): Severity | undefined {
  if (!value) return undefined;
  return SEVERITIES.find((s) => s.toLowerCase() === value.toLowerCase());
}

const dateOnly = (d: Date | null): string | null => (d ? d.toISOString().slice(0, 10) : null);

const oneOf = <T extends string>(value: string | null, allowed: readonly T[]): T | null =>
  value && (allowed as readonly string[]).includes(value) ? (value as T) : null;

export function toVulnerabilityDto(v: Vulnerability): VulnerabilityDto {
  const nvdScored = v.cvssScore !== null;
  const nvdCwes = v.cweIds.filter((id) => /^CWE-\d+$/.test(id));
  return {
    cveId: v.cveId,
    description: v.description ?? v.recordDescription,
    cvssScore: nvdScored ? v.cvssScore : v.recordCvssScore,
    cvssSeverity: nvdScored ? v.cvssSeverity : v.recordCvssSeverity,
    cvssVector: nvdScored ? v.cvssVector : v.recordCvssVector,
    cvssVersion: nvdScored ? v.cvssVersion : v.recordCvssVersion,
    cvssSource: nvdScored ? v.cvssSource : v.recordCvssSource,
    cvssFrom: nvdScored ? 'nvd' : v.recordCvssScore !== null ? 'cve_record' : null,
    cweIds: nvdCwes.length ? nvdCwes : v.recordCweIds ?? [],
    nvdStatus: v.nvdStatus,
    nvdPublishedAt: dateOnly(v.nvdPublishedAt),
    kev: v.kev,
    kevDateAdded: dateOnly(v.kevDateAdded),
    kevDueDate: dateOnly(v.kevDueDate),
    kevRansomwareUse: v.kevRansomwareUse,
    kevVendor: v.kevVendor,
    kevProduct: v.kevProduct,
    kevName: v.kevName,
    kevRequiredAction: v.kevRequiredAction,
    epss: v.epss,
    epssPercentile: v.epssPercentile,
    recordState: v.recordState,
    ssvcExploitation: oneOf(v.ssvcExploitation, ['none', 'poc', 'active'] as const),
    ssvcAutomatable: oneOf(v.ssvcAutomatable, ['yes', 'no'] as const),
    ssvcTechnicalImpact: oneOf(v.ssvcTechnicalImpact, ['partial', 'total'] as const),
    ssvcAssessedAt: dateOnly(v.ssvcAssessedAt),
  };
}

const listSelect = {
  id: true,
  title: true,
  source: true,
  url: true,
  publishedAt: true,
  severity: true,
  attackType: true,
  riskScore: true,
  status: true,
  summary: true,
  description: true,
  severityFactors: true,
  clusterId: true,
  _count: { select: { vulnerabilities: true } },
  vulnerabilities: {
    where: { vulnerability: { kev: true } },
    select: { cveId: true },
    take: 5,
  },
} satisfies Prisma.IncidentSelect;

type ListRow = Prisma.IncidentGetPayload<{ select: typeof listSelect }>;

function clip(text: string | null, max: number): string | null {
  if (!text) return null;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > max * 0.6 ? cut.lastIndexOf(' ') : max).trimEnd()}…`;
}

function topFactorLabel(value: Prisma.JsonValue | null): string | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const first = value[0] as { label?: unknown } | null;
  return first && typeof first.label === 'string' ? first.label : null;
}

function toListItem(row: ListRow, alsoReportedBy: string[] = []): IncidentListItem {
  return {
    id: row.id,
    title: row.title,
    source: row.source,
    url: row.url,
    publishedAt: row.publishedAt.toISOString(),
    severity: parseSeverity(row.severity) ?? null,
    attackType: row.attackType,
    riskScore: row.riskScore,
    status: (row.status ?? 'pending') as IncidentStatus,
    summary: row.summary,
    cveCount: row._count.vulnerabilities,
    exploitedCves: row.vulnerabilities.map((v) => v.cveId),
    topFactor: topFactorLabel(row.severityFactors),
    excerpt: clip(row.description, 320),
    alsoReportedBy,
  };
}

async function otherOutlets(rows: ListRow[]): Promise<Map<string, string[]>> {
  const clusters = Array.from(new Set(rows.map((r) => r.clusterId).filter((id): id is string => Boolean(id))));
  if (clusters.length === 0) return new Map();
  const members = await prisma.incident.findMany({
    where: { clusterId: { in: clusters } },
    select: { id: true, clusterId: true, source: true },
    orderBy: { publishedAt: 'asc' },
  });
  const byCluster = new Map<string, Array<{ id: string; source: string }>>();
  for (const m of members) if (m.clusterId) byCluster.set(m.clusterId, [...(byCluster.get(m.clusterId) ?? []), m]);
  const out = new Map<string, string[]>();
  for (const row of rows) {
    if (!row.clusterId) continue;
    const others = (byCluster.get(row.clusterId) ?? []).filter((m) => m.id !== row.id && m.source !== row.source).map((m) => m.source);
    out.set(row.id, Array.from(new Set(others)));
  }
  return out;
}

export const RANGE_HOURS = { '24h': 24, '7d': 24 * 7, '30d': 24 * 30 } as const;
export type RangeKey = keyof typeof RANGE_HOURS | 'all';

export function parseRange(value: string | null | undefined): RangeKey {
  return value === '24h' || value === '7d' || value === '30d' || value === 'all' ? value : '7d';
}

export interface IncidentQuery {
  page?: number;
  limit?: number;
  severity?: Severity;
  attackType?: string;
  search?: string;
  range?: RangeKey;
  exploitedOnly?: boolean;
  collapseGroups?: boolean;
}

export async function getIncidents(options: IncidentQuery): Promise<{ incidents: IncidentListItem[]; total: number }> {
  const page = Math.max(1, options.page || 1);
  const limit = Math.min(500, Math.max(1, options.limit || 10));
  const and: Prisma.IncidentWhereInput[] = [];

  if (options.severity) and.push({ severity: options.severity });
  if (options.attackType) and.push({ attackType: { contains: options.attackType, mode: 'insensitive' } });
  if (options.search) {
    const contains = { contains: options.search, mode: 'insensitive' as const };
    and.push({
      OR: [
        { title: contains },
        { description: contains },
        { summary: contains },
        { attackType: contains },
        { vulnerabilities: { some: { cveId: contains } } },
      ],
    });
  }
  if (options.range && options.range !== 'all') {
    and.push({ publishedAt: { gte: new Date(Date.now() - RANGE_HOURS[options.range] * 3600 * 1000) } });
  }
  if (options.exploitedOnly) and.push({ vulnerabilities: { some: { vulnerability: { kev: true } } } });
  if (options.collapseGroups ?? !options.search) and.push({ clusterPrimary: true });

  const where: Prisma.IncidentWhereInput = and.length ? { AND: and } : {};
  const [total, rows] = await prisma.$transaction([
    prisma.incident.count({ where }),
    prisma.incident.findMany({
      where,
      select: listSelect,
      orderBy: { publishedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  const outlets = await otherOutlets(rows);
  return { incidents: rows.map((row) => toListItem(row, outlets.get(row.id) ?? [])), total };
}

export async function getIncidentDetail(id: string): Promise<IncidentDetail | null> {
  if (!UUID_PATTERN.test(id)) return null;
  const row = await prisma.incident.findUnique({
    where: { id },
    select: {
      ...listSelect,
      description: true,
      analysis: true,
      analysisVersion: true,
      severityFactors: true,
      textStatus: true,
    },
  });
  if (!row) return null;
  const analysis = row.analysisVersion !== null && row.analysis ? (row.analysis as unknown as StoryAnalysis) : null;
  const [links, concepts, coverageRows, breachLinks, leakSite] = await Promise.all([
    prisma.incidentVulnerability.findMany({ where: { incidentId: id }, select: { vulnerability: true } }),
    prisma.incidentConcept.findMany({ where: { incidentId: id }, select: { conceptSlug: true, evidence: true } }),
    row.clusterId
      ? prisma.incident.findMany({
          where: { clusterId: row.clusterId, id: { not: id } },
          orderBy: { publishedAt: 'asc' },
          select: { id: true, title: true, source: true, url: true, publishedAt: true },
        })
      : Promise.resolve([]),
    prisma.incidentBreach.findMany({ where: { incidentId: id }, include: { breach: true } }),
    getLeakSiteContext(row.title, row.publishedAt, analysis).catch((): LeakSiteContext => ({ claims: [], actorActivity: null })),
  ]);
  const coverage: CoverageItem[] = coverageRows.map((c) => ({ ...c, publishedAt: c.publishedAt.toISOString() }));
  const breaches: BreachDto[] = breachLinks.map(({ breach: b, matchedOn }) => ({
    name: b.name,
    title: b.title,
    domain: b.domain,
    breachDate: dateOnly(b.breachDate),
    addedDate: b.addedAt.toISOString().slice(0, 10),
    pwnCount: Number(b.pwnCount),
    description: b.description,
    dataClasses: b.dataClasses,
    isVerified: b.isVerified,
    isSensitive: b.isSensitive,
    matchedOn,
  }));

  const vulnerabilities = links
    .map((link) => toVulnerabilityDto(link.vulnerability))
    .sort((a, b) => Number(b.kev) - Number(a.kev) || (b.cvssScore ?? -1) - (a.cvssScore ?? -1) || a.cveId.localeCompare(b.cveId));

  return {
    ...toListItem(row, Array.from(new Set(coverage.map((c) => c.source).filter((source) => source !== row.source)))),
    description: row.description,
    analysis: row.analysis,
    analysisVersion: row.analysisVersion,
    severityFactors: Array.isArray(row.severityFactors) ? (row.severityFactors as unknown as SeverityFactor[]) : [],
    textStatus: row.textStatus as TextStatus,
    vulnerabilities,
    concepts: concepts.map((c) => ({ slug: c.conceptSlug, evidence: c.evidence })),
    coverage,
    breaches,
    leakSite,
  };
}

const LEAK_SITE_TYPES = new Set(['ransomware', 'data_breach']);
const DAY_MS = 24 * 3600 * 1000;

export async function getLeakSiteContext(title: string, publishedAt: Date, analysis: StoryAnalysis | null): Promise<LeakSiteContext> {
  const actorSlug = analysis?.threat_actor?.slug ?? null;
  const relevant = analysis && (LEAK_SITE_TYPES.has(analysis.incident_type) || analysis.ransomware_attack !== null);
  const now = Date.now();

  const [candidates, groupCounts] = await Promise.all([
    relevant
      ? prisma.ransomwareVictim.findMany({
          where: { discoveredAt: { gte: new Date(publishedAt.getTime() - 45 * DAY_MS), lte: new Date(publishedAt.getTime() + 30 * DAY_MS) } },
          select: { victim: true, groupName: true, country: true, sector: true, discoveredAt: true },
        })
      : Promise.resolve([]),
    actorSlug
      ? prisma.ransomwareVictim.groupBy({ by: ['groupName'], where: { discoveredAt: { gte: new Date(now - 30 * DAY_MS) } }, _count: { _all: true } })
      : Promise.resolve([]),
  ]);

  const claims = candidates
    .filter((c) => victimMentionedIn(c.victim, title))
    .slice(0, 5)
    .map((c) => ({
      victim: c.victim,
      group: groupLabel(c.groupName),
      actorSlug: actorForGroup(c.groupName)?.slug ?? null,
      country: c.country,
      sector: c.sector,
      discoveredAt: c.discoveredAt.toISOString(),
    }));

  let actorActivity: LeakSiteContext['actorActivity'] = null;
  const groups = groupCounts.filter((g) => actorForGroup(g.groupName)?.slug === actorSlug).map((g) => g.groupName);
  if (actorSlug && groups.length > 0) {
    const last30d = groupCounts.filter((g) => groups.includes(g.groupName)).reduce((sum, g) => sum + g._count._all, 0);
    const last7d = await prisma.ransomwareVictim.count({ where: { groupName: { in: groups }, discoveredAt: { gte: new Date(now - 7 * DAY_MS) } } });
    actorActivity = { label: groupLabel(groups[0]), groups, last30d, last7d };
  }
  return { claims, actorActivity };
}

export interface LeakSiteStats {
  total7d: number;
  total30d: number;
  topGroups: Array<{ group: string; label: string; actorSlug: string | null; count: number }>;
  topSectors: Array<{ sector: string; count: number }>;
  topCountries: Array<{ country: string; count: number }>;
  latest: Array<{ victim: string; group: string; actorSlug: string | null; country: string | null; sector: string | null; discoveredAt: string }>;
  syncedAt: string | null;
}

export async function getLeakSiteStats(days = 7, groupLimit = 8): Promise<LeakSiteStats> {
  const since = new Date(Date.now() - days * DAY_MS);
  const [total7d, total30d, groups, sectors, countries, latest, sync] = await Promise.all([
    prisma.ransomwareVictim.count({ where: { discoveredAt: { gte: new Date(Date.now() - 7 * DAY_MS) } } }),
    prisma.ransomwareVictim.count({ where: { discoveredAt: { gte: new Date(Date.now() - 30 * DAY_MS) } } }),
    prisma.ransomwareVictim.groupBy({ by: ['groupName'], where: { discoveredAt: { gte: since } }, _count: { _all: true } }),
    prisma.ransomwareVictim.groupBy({ by: ['sector'], where: { discoveredAt: { gte: since }, sector: { not: null } }, _count: { _all: true } }),
    prisma.ransomwareVictim.groupBy({ by: ['country'], where: { discoveredAt: { gte: since }, country: { not: null } }, _count: { _all: true } }),
    prisma.ransomwareVictim.findMany({ where: { discoveredAt: { gte: since } }, orderBy: { discoveredAt: 'desc' }, take: 8 }),
    prisma.syncState.findUnique({ where: { key: 'ransomware-live' } }),
  ]);
  const merged = new Map<string, { group: string; label: string; actorSlug: string | null; count: number }>();
  for (const g of groups) {
    const actor = actorForGroup(g.groupName);
    const key = actor?.slug ?? g.groupName.toLowerCase();
    const current = merged.get(key) ?? { group: g.groupName, label: groupLabel(g.groupName), actorSlug: actor?.slug ?? null, count: 0 };
    current.count += g._count._all;
    merged.set(key, current);
  }
  return {
    total7d,
    total30d,
    topGroups: Array.from(merged.values()).sort((a, b) => b.count - a.count).slice(0, groupLimit),
    topSectors: sectors.map((s) => ({ sector: s.sector ?? '', count: s._count._all })).sort((a, b) => b.count - a.count).slice(0, 6),
    topCountries: countries.map((c) => ({ country: c.country ?? '', count: c._count._all })).sort((a, b) => b.count - a.count).slice(0, 6),
    latest: latest.map((v) => ({
      victim: v.victim,
      group: groupLabel(v.groupName),
      actorSlug: actorForGroup(v.groupName)?.slug ?? null,
      country: v.country,
      sector: v.sector,
      discoveredAt: v.discoveredAt.toISOString(),
    })),
    syncedAt: sync?.status === 'ok' ? sync.syncedAt.toISOString() : null,
  };
}

export async function getRecentHibpBreaches(days: number, take = 6): Promise<Array<Omit<BreachDto, 'matchedOn'>>> {
  const rows = await prisma.breach.findMany({
    where: { addedAt: { gte: new Date(Date.now() - days * DAY_MS) }, isFabricated: false, isSpamList: false },
    orderBy: { addedAt: 'desc' },
    take,
  });
  return rows.map((b) => ({
    name: b.name,
    title: b.title,
    domain: b.domain,
    breachDate: dateOnly(b.breachDate),
    addedDate: b.addedAt.toISOString().slice(0, 10),
    pwnCount: Number(b.pwnCount),
    description: b.description,
    dataClasses: b.dataClasses,
    isVerified: b.isVerified,
    isSensitive: b.isSensitive,
  }));
}
