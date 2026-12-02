import { parseHTML } from 'linkedom';
import { prisma } from '../lib/db';
import { fetchJson } from '../lib/http';
import type { IncidentType } from '../lib/types';

const HIBP_BREACHES_URL = 'https://haveibeenpwned.com/api/v3/breaches';
const DAY = 24 * 3600 * 1000;

export interface HibpBreach {
  Name: string;
  Title: string;
  Domain: string;
  BreachDate: string;
  AddedDate: string;
  ModifiedDate?: string;
  PwnCount: number;
  Description: string;
  DataClasses: string[];
  IsVerified: boolean;
  IsFabricated: boolean;
  IsSensitive: boolean;
  IsRetired: boolean;
  IsSpamList: boolean;
  IsMalware?: boolean;
  IsStealerLog?: boolean;
}

export interface BreachCandidate {
  name: string;
  title: string;
  domain: string | null;
  breachDate: Date | null;
  addedAt: Date;
  isFabricated: boolean;
  isSpamList: boolean;
  isStealerLog: boolean;
}

export interface StoryForBreach {
  id: string;
  title: string;
  publishedAt: Date;
  incidentType: IncidentType | null;
  reportsDataLoss: boolean;
}

export interface BreachMatch {
  incidentId: string;
  breachName: string;
  matchedOn: 'name' | 'domain';
}

const BREACH_TYPES = new Set<IncidentType>(['data_breach', 'ransomware', 'fraud_scam', 'supply_chain']);
const GENERIC_TITLES = new Set(['data', 'breach', 'leak', 'users', 'online', 'forum', 'shop', 'store', 'game', 'games', 'chat', 'dating', 'mail', 'cloud', 'app']);

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function toDate(value: string | undefined | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function htmlToPlain(html: string): string {
  if (!html) return '';
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  return (document.body?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function namePattern(title: string): RegExp | null {
  const clean = title.trim();
  if (clean.length < 3 || GENERIC_TITLES.has(clean.toLowerCase())) return null;
  if (!/[A-Z0-9]/.test(clean.charAt(0))) return null;
  const flags = clean.length >= 6 ? 'i' : '';
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(clean)}(?![\\p{L}\\p{N}])`, `u${flags}`);
}

function inWindow(story: StoryForBreach, breach: BreachCandidate): boolean {
  const published = story.publishedAt.getTime();
  const start = (breach.breachDate ?? breach.addedAt).getTime() - 7 * DAY;
  const end = breach.addedAt.getTime() + 60 * DAY;
  return published >= start && published <= end;
}

export function matchBreaches(stories: StoryForBreach[], breaches: BreachCandidate[]): BreachMatch[] {
  const usable = breaches
    .filter((b) => !b.isFabricated && !b.isSpamList && !b.isStealerLog)
    .map((b) => ({
      breach: b,
      name: namePattern(b.title),
      domain: b.domain && b.domain.length >= 6 ? new RegExp(`(?<![\\w.-])${escapeRegExp(b.domain)}(?![\\w-])`, 'i') : null,
    }));
  const matches: BreachMatch[] = [];
  for (const story of stories) {
    if (!story.reportsDataLoss && !(story.incidentType && BREACH_TYPES.has(story.incidentType))) continue;
    for (const { breach, name, domain } of usable) {
      if (!inWindow(story, breach)) continue;
      if (name?.test(story.title)) matches.push({ incidentId: story.id, breachName: breach.name, matchedOn: 'name' });
      else if (domain?.test(story.title)) matches.push({ incidentId: story.id, breachName: breach.name, matchedOn: 'domain' });
    }
  }
  return matches;
}

export class BreachIntelAgent {
  async syncCatalog(): Promise<{ breaches: number }> {
    const list = await fetchJson<HibpBreach[]>(HIBP_BREACHES_URL, {}, 60000);
    if (!Array.isArray(list) || list.length < 100) throw new Error(`HIBP breach list looks truncated (${Array.isArray(list) ? list.length : 0} entries)`);
    const now = new Date();
    const rows = list
      .map((b) => ({
        name: b.Name,
        title: b.Title,
        domain: b.Domain || null,
        breachDate: toDate(b.BreachDate),
        addedAt: toDate(b.AddedDate),
        modifiedAt: toDate(b.ModifiedDate),
        pwnCount: BigInt(Math.max(0, Math.round(b.PwnCount || 0))),
        description: htmlToPlain(b.Description) || null,
        dataClasses: b.DataClasses ?? [],
        isVerified: Boolean(b.IsVerified),
        isFabricated: Boolean(b.IsFabricated),
        isSensitive: Boolean(b.IsSensitive),
        isRetired: Boolean(b.IsRetired),
        isSpamList: Boolean(b.IsSpamList),
        isMalware: Boolean(b.IsMalware),
        isStealerLog: Boolean(b.IsStealerLog),
        syncedAt: now,
      }))
      .filter((r): r is typeof r & { addedAt: Date } => r.addedAt !== null && Boolean(r.name));

    for (let i = 0; i < rows.length; i += 200) {
      await prisma.$transaction(
        rows.slice(i, i + 200).map((row) => prisma.breach.upsert({ where: { name: row.name }, create: row, update: row }))
      );
    }
    return { breaches: rows.length };
  }

  async linkRecentStories(days = 60): Promise<{ linked: number }> {
    const since = new Date(Date.now() - days * DAY);
    const [stories, breaches] = await Promise.all([
      prisma.incident.findMany({
        where: { publishedAt: { gte: since }, analysisVersion: { not: null } },
        select: { id: true, title: true, publishedAt: true, analysis: true },
      }),
      prisma.breach.findMany({
        select: { name: true, title: true, domain: true, breachDate: true, addedAt: true, isFabricated: true, isSpamList: true, isStealerLog: true },
      }),
    ]);
    const candidates = stories.map((s) => {
      const analysis = (s.analysis ?? {}) as { incident_type?: IncidentType; records_affected?: unknown; data_exposed?: unknown };
      return {
        id: s.id,
        title: s.title,
        publishedAt: s.publishedAt,
        incidentType: analysis.incident_type ?? null,
        reportsDataLoss: Boolean(analysis.records_affected || analysis.data_exposed),
      };
    });
    const matches = matchBreaches(candidates, breaches);
    await prisma.$transaction([
      prisma.incidentBreach.deleteMany({ where: { incidentId: { in: stories.map((s) => s.id) } } }),
      prisma.incidentBreach.createMany({ data: matches, skipDuplicates: true }),
    ]);
    return { linked: matches.length };
  }
}
