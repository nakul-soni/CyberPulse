import { createHash } from 'node:crypto';
import { prisma } from '../lib/db';
import { fetchJson } from '../lib/http';

const DATASET_URL = (year: number): string => `https://data.ransomware.live/${year}-victims.json`;
const DAY = 24 * 3600 * 1000;
const KEEP_DAYS = 180;

export interface LeakSiteRecord {
  post_title?: string;
  group_name?: string;
  discovered?: string;
  published?: string;
  website?: string;
  country?: string;
  activity?: string;
}

export interface VictimRow {
  id: string;
  victim: string;
  groupName: string;
  country: string | null;
  sector: string | null;
  website: string | null;
  discoveredAt: Date;
  publishedAt: Date | null;
}

const toDate = (value: string | undefined): Date | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const SECTOR_UNKNOWN = new Set(['', 'not found', 'other', 'unknown']);

export function parseVictims(records: LeakSiteRecord[], since: Date): VictimRow[] {
  const rows = new Map<string, VictimRow>();
  for (const r of records) {
    const victim = r.post_title?.replace(/\s+/g, ' ').trim();
    const groupName = r.group_name?.trim();
    const discoveredAt = toDate(r.discovered);
    if (!victim || !groupName || !discoveredAt || discoveredAt < since) continue;
    const id = createHash('sha256').update(`${groupName}|${victim}|${r.published ?? r.discovered}`).digest('hex').slice(0, 40);
    const sector = r.activity?.trim() ?? '';
    rows.set(id, {
      id,
      victim: victim.slice(0, 300),
      groupName: groupName.slice(0, 100),
      country: r.country && /^[A-Z]{2}$/.test(r.country) ? r.country : null,
      sector: SECTOR_UNKNOWN.has(sector.toLowerCase()) ? null : sector.slice(0, 100),
      website: r.website?.trim() ? r.website.trim().slice(0, 200) : null,
      discoveredAt,
      publishedAt: toDate(r.published),
    });
  }
  return Array.from(rows.values());
}

export class RansomwareIntelAgent {
  async syncVictims(now = new Date()): Promise<{ downloaded: number; stored: number; pruned: number }> {
    const year = now.getUTCFullYear();
    const years = now.getTime() - Date.UTC(year, 0, 1) < 45 * DAY ? [year - 1, year] : [year];
    const since = new Date(now.getTime() - KEEP_DAYS * DAY);
    const records: LeakSiteRecord[] = [];
    for (const y of years) {
      const data = await fetchJson<LeakSiteRecord[]>(DATASET_URL(y), {}, 180000);
      if (!Array.isArray(data)) throw new Error(`ransomware.live ${y} dataset is not a list`);
      records.push(...data);
    }
    const rows = parseVictims(records, since);
    if (records.length > 0 && rows.length === 0) throw new Error('ransomware.live dataset had no recent victims; refusing to overwrite');

    let stored = 0;
    for (let i = 0; i < rows.length; i += 1000) {
      const result = await prisma.ransomwareVictim.createMany({ data: rows.slice(i, i + 1000), skipDuplicates: true });
      stored += result.count;
    }
    const pruned = await prisma.ransomwareVictim.deleteMany({ where: { discoveredAt: { lt: since } } });
    return { downloaded: records.length, stored, pruned: pruned.count };
  }
}
