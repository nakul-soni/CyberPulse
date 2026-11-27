import { PrismaPg } from '@prisma/adapter-pg';
import { Client, PoolConfig } from 'pg';
import { Prisma, PrismaClient } from '../generated/prisma/client';
import type { Vulnerability } from '../generated/prisma/client';
import type {
  IncidentDetail,
  IncidentListItem,
  IncidentStatus,
  Severity,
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

export function toVulnerabilityDto(v: Vulnerability): VulnerabilityDto {
  return {
    cveId: v.cveId,
    description: v.description,
    cvssScore: v.cvssScore,
    cvssSeverity: v.cvssSeverity,
    cvssVector: v.cvssVector,
    cvssVersion: v.cvssVersion,
    cvssSource: v.cvssSource,
    cweIds: v.cweIds,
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

function toListItem(row: ListRow): IncidentListItem {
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
  };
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
  return { incidents: rows.map(toListItem), total };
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
  const [links, concepts] = await Promise.all([
    prisma.incidentVulnerability.findMany({ where: { incidentId: id }, select: { vulnerability: true } }),
    prisma.incidentConcept.findMany({ where: { incidentId: id }, select: { conceptSlug: true, evidence: true } }),
  ]);

  const vulnerabilities = links
    .map((link) => toVulnerabilityDto(link.vulnerability))
    .sort((a, b) => Number(b.kev) - Number(a.kev) || (b.cvssScore ?? -1) - (a.cvssScore ?? -1) || a.cveId.localeCompare(b.cveId));

  return {
    ...toListItem(row),
    description: row.description,
    analysis: row.analysis,
    analysisVersion: row.analysisVersion,
    severityFactors: Array.isArray(row.severityFactors) ? (row.severityFactors as unknown as SeverityFactor[]) : [],
    textStatus: row.textStatus as TextStatus,
    vulnerabilities,
    concepts: concepts.map((c) => ({ slug: c.conceptSlug, evidence: c.evidence })),
  };
}
