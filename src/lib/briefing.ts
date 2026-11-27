import { getIncidents, prisma } from './db';
import { threatLevel, threatReason, type ThreatLevel } from './severity';
import type { IncidentListItem } from './types';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const PULSE_DAYS = 14;

export interface PulseDay {
  date: string;
  serious: number;
  other: number;
}

export interface ExploitedItem {
  cveId: string;
  name: string | null;
  vendor: string | null;
  product: string | null;
  dateAdded: string | null;
  ransomware: boolean;
  cvssScore: number | null;
  story: { id: string; title: string } | null;
}

export interface Briefing {
  generatedAt: string;
  lastUpdated: string | null;
  window: {
    total: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    unrated: number;
    exploitedCves: number;
    previousTotal: number;
    previousSerious: number;
  };
  level: ThreatLevel;
  reason: string;
  pulse: PulseDay[];
  topStories: IncidentListItem[];
  exploited: ExploitedItem[];
  attackMix: Array<{ type: string; count: number }>;
  sources: Array<{ source: string; count: number; fullText: number }>;
  weekTotal: number;
}

interface PulseRow {
  day: string;
  serious: bigint;
  total: bigint;
}

function emptyBriefing(): Briefing {
  return {
    generatedAt: new Date().toISOString(),
    lastUpdated: null,
    window: { total: 0, critical: 0, high: 0, medium: 0, low: 0, unrated: 0, exploitedCves: 0, previousTotal: 0, previousSerious: 0 },
    level: 'Guarded',
    reason: 'No new stories in the last 24 hours.',
    pulse: [],
    topStories: [],
    exploited: [],
    attackMix: [],
    sources: [],
    weekTotal: 0,
  };
}

export async function getBriefing(): Promise<Briefing> {
  const now = Date.now();
  const since24 = new Date(now - DAY);
  const since48 = new Date(now - 2 * DAY);
  const since7 = new Date(now - 7 * DAY);
  const since14 = new Date(now - 14 * DAY);
  const pulseStart = new Date(now - (PULSE_DAYS - 1) * DAY);
  pulseStart.setUTCHours(0, 0, 0, 0);

  const [severityNow, severityPrev, exploitedNow, pulseRows, lastLog, exploitedRows, mixRows, sourceRows, weekTotal] = await Promise.all([
    prisma.incident.groupBy({ by: ['severity'], where: { publishedAt: { gte: since24 } }, _count: { _all: true } }),
    prisma.incident.groupBy({ by: ['severity'], where: { publishedAt: { gte: since48, lt: since24 } }, _count: { _all: true } }),
    prisma.vulnerability.count({ where: { kev: true, incidents: { some: { incident: { publishedAt: { gte: since24 } } } } } }),
    prisma.$queryRaw<PulseRow[]>`
      SELECT to_char(date_trunc('day', published_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
             count(*) FILTER (WHERE severity IN ('Critical', 'High')) AS serious,
             count(*) AS total
      FROM incidents
      WHERE published_at >= ${pulseStart}
      GROUP BY 1 ORDER BY 1`,
    prisma.ingestionLog.findFirst({ where: { status: 'completed' }, orderBy: { completedAt: 'desc' }, select: { completedAt: true } }),
    prisma.vulnerability.findMany({
      where: { kev: true, incidents: { some: { incident: { publishedAt: { gte: since14 } } } } },
      orderBy: [{ kevDateAdded: { sort: 'desc', nulls: 'last' } }, { cveId: 'desc' }],
      take: 6,
      select: {
        cveId: true,
        kevName: true,
        kevVendor: true,
        kevProduct: true,
        kevDateAdded: true,
        kevRansomwareUse: true,
        cvssScore: true,
        incidents: {
          where: { incident: { publishedAt: { gte: since14 } } },
          orderBy: { incident: { publishedAt: 'desc' } },
          take: 1,
          select: { incident: { select: { id: true, title: true } } },
        },
      },
    }),
    prisma.incident.groupBy({
      by: ['attackType'],
      where: { publishedAt: { gte: since7 }, attackType: { not: null } },
      _count: { _all: true },
    }),
    prisma.incident.groupBy({ by: ['source', 'textStatus'], where: { publishedAt: { gte: since7 } }, _count: { _all: true } }),
    prisma.incident.count({ where: { publishedAt: { gte: since7 } } }),
  ]);

  const count = (rows: typeof severityNow, sev: string | null) => rows.find((r) => r.severity === sev)?._count._all ?? 0;
  const total = severityNow.reduce((sum, r) => sum + r._count._all, 0);
  const window = {
    total,
    critical: count(severityNow, 'Critical'),
    high: count(severityNow, 'High'),
    medium: count(severityNow, 'Medium'),
    low: count(severityNow, 'Low'),
    unrated: count(severityNow, null),
    exploitedCves: exploitedNow,
    previousTotal: severityPrev.reduce((sum, r) => sum + r._count._all, 0),
    previousSerious: count(severityPrev, 'Critical') + count(severityPrev, 'High'),
  };

  const byDay = new Map(pulseRows.map((r) => [r.day, r]));
  const pulse: PulseDay[] = Array.from({ length: PULSE_DAYS }, (_, i) => {
    const day = new Date(pulseStart.getTime() + i * DAY).toISOString().slice(0, 10);
    const row = byDay.get(day);
    const serious = row ? Number(row.serious) : 0;
    return { date: day, serious, other: row ? Number(row.total) - serious : 0 };
  });

  const sourceMap = new Map<string, { source: string; count: number; fullText: number }>();
  for (const row of sourceRows) {
    const entry = sourceMap.get(row.source) ?? { source: row.source, count: 0, fullText: 0 };
    entry.count += row._count._all;
    if (row.textStatus === 'full') entry.fullText += row._count._all;
    sourceMap.set(row.source, entry);
  }

  const topStories = (
    await getIncidents({ range: '7d', limit: 40 }).catch(() => ({ incidents: [] as IncidentListItem[], total: 0 }))
  ).incidents
    .filter((i) => new Date(i.publishedAt).getTime() >= now - 3 * DAY)
    .sort((a, b) => (b.riskScore ?? -1) - (a.riskScore ?? -1) || Number(Boolean(b.summary)) - Number(Boolean(a.summary)))
    .slice(0, 4);

  const inputs = { critical: window.critical, high: window.high, exploitedCves: window.exploitedCves };

  return {
    generatedAt: new Date(now).toISOString(),
    lastUpdated: lastLog?.completedAt?.toISOString() ?? null,
    window,
    level: threatLevel(inputs),
    reason: threatReason(inputs, total),
    pulse,
    topStories,
    exploited: exploitedRows.map((v) => ({
      cveId: v.cveId,
      name: v.kevName,
      vendor: v.kevVendor,
      product: v.kevProduct,
      dateAdded: v.kevDateAdded ? v.kevDateAdded.toISOString().slice(0, 10) : null,
      ransomware: v.kevRansomwareUse?.toLowerCase() === 'known',
      cvssScore: v.cvssScore,
      story: v.incidents[0]?.incident ?? null,
    })),
    attackMix: mixRows
      .map((r) => ({ type: r.attackType ?? 'Other', count: r._count._all }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7),
    sources: Array.from(sourceMap.values()).sort((a, b) => b.count - a.count),
    weekTotal,
  };
}

export async function getBriefingSafe(): Promise<{ briefing: Briefing; ok: boolean }> {
  try {
    return { briefing: await getBriefing(), ok: true };
  } catch (error: unknown) {
    console.error('❌ Briefing query failed:', error instanceof Error ? error.message : error);
    return { briefing: emptyBriefing(), ok: false };
  }
}
