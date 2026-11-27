import Parser from 'rss-parser';
import { USER_AGENT } from '../lib/http';

export interface RSSFeedItem {
  title: string;
  description?: string;
  content?: string;
  url: string;
  publishedAt: Date;
  source: string;
}

export type SourceKind = 'news' | 'research' | 'advisory';

export interface RSSSource {
  name: string;
  url: string;
  kind: SourceKind;
  enabled: boolean;
  paged?: boolean;
}

export const RSS_SOURCES: RSSSource[] = [
  { name: 'The Hacker News', url: 'https://feeds.feedburner.com/TheHackersNews', kind: 'news', enabled: true },
  { name: 'BleepingComputer', url: 'https://www.bleepingcomputer.com/feed/', kind: 'news', enabled: true },
  { name: 'SecurityWeek', url: 'https://www.securityweek.com/feed/', kind: 'news', enabled: true, paged: true },
  { name: 'Dark Reading', url: 'https://www.darkreading.com/rss.xml', kind: 'news', enabled: true },
  { name: 'Krebs on Security', url: 'https://krebsonsecurity.com/feed/', kind: 'news', enabled: true },
  { name: 'Security Affairs', url: 'https://securityaffairs.com/feed', kind: 'news', enabled: true, paged: true },
  { name: 'The Record', url: 'https://therecord.media/feed', kind: 'news', enabled: true },
  { name: 'CyberScoop', url: 'https://cyberscoop.com/feed/', kind: 'news', enabled: true, paged: true },
  { name: 'Help Net Security', url: 'https://www.helpnetsecurity.com/feed/', kind: 'news', enabled: true },
  { name: 'Infosecurity Magazine', url: 'https://www.infosecurity-magazine.com/rss/news/', kind: 'news', enabled: true },
  { name: 'HackRead', url: 'https://www.hackread.com/feed/', kind: 'news', enabled: true, paged: true },
  { name: 'The Register', url: 'https://www.theregister.com/security/headlines.atom', kind: 'news', enabled: true },
  { name: 'Wired Security', url: 'https://www.wired.com/feed/category/security/latest/rss', kind: 'news', enabled: true },
  { name: 'DataBreaches.net', url: 'https://databreaches.net/feed/', kind: 'news', enabled: true, paged: true },
  { name: 'Graham Cluley', url: 'https://grahamcluley.com/feed/', kind: 'news', enabled: true, paged: true },
  { name: 'Schneier on Security', url: 'https://www.schneier.com/feed/atom/', kind: 'news', enabled: true },
  { name: 'CISA Advisories', url: 'https://www.cisa.gov/cybersecurity-advisories/all.xml', kind: 'advisory', enabled: true },
  { name: 'SANS ISC', url: 'https://isc.sans.edu/rssfeed_full.xml', kind: 'research', enabled: true },
  { name: 'Malwarebytes Labs', url: 'https://www.malwarebytes.com/blog/feed/index.xml', kind: 'research', enabled: true },
  { name: 'Unit 42', url: 'https://unit42.paloaltonetworks.com/feed/', kind: 'research', enabled: true, paged: true },
  { name: 'Cisco Talos', url: 'https://blog.talosintelligence.com/rss/', kind: 'research', enabled: true },
  { name: 'Check Point Research', url: 'https://research.checkpoint.com/feed/', kind: 'research', enabled: true, paged: true },
  { name: 'Securelist', url: 'https://securelist.com/feed/', kind: 'research', enabled: true, paged: true },
  { name: 'ESET WeLiveSecurity', url: 'https://www.welivesecurity.com/en/rss/feed/', kind: 'research', enabled: true },
  { name: 'Rapid7', url: 'https://www.rapid7.com/blog/rss/', kind: 'research', enabled: true },
  { name: 'Google Threat Intelligence', url: 'https://feeds.feedburner.com/threatintelligence/pvexyqv7v0v', kind: 'research', enabled: true },
];

const parser = new Parser({
  timeout: 15000,
  maxRedirects: 5,
  headers: { 'User-Agent': USER_AGENT },
});

const FEED_BOILERPLATE = /\s*The post .{0,300}? appeared first on [^.]{1,80}\.?\s*$/i;
const MAX_DESCRIPTION_CHARS = 800;
const MAX_BACKFILL_PAGES = 6;
const DAY = 86400000;

export function stripFeedBoilerplate(text: string | undefined): string | undefined {
  const cleaned = text?.replace(FEED_BOILERPLATE, '').trim();
  return cleaned || undefined;
}

function parseDate(...candidates: Array<string | undefined>): Date {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const date = new Date(candidate);
    if (!Number.isNaN(date.getTime()) && date.getTime() <= Date.now() + DAY) return date;
  }
  return new Date();
}

function pageUrl(url: string, page: number): string {
  if (page <= 1) return url;
  return `${url}${url.includes('?') ? '&' : '?'}paged=${page}`;
}

export interface FetchOptions {
  maxAgeDays: number;
  backfillDays?: number;
}

export class NewsIngestionAgent {
  private async fetchPage(source: RSSSource, url: string): Promise<RSSFeedItem[]> {
    const feed = await parser.parseURL(url);
    const items: RSSFeedItem[] = [];
    for (const item of feed.items || []) {
      if (!item.link || !item.title) continue;
      items.push({
        title: item.title.trim(),
        description: stripFeedBoilerplate(item.contentSnippet)?.slice(0, MAX_DESCRIPTION_CHARS),
        content: stripFeedBoilerplate(item.content || item.contentSnippet),
        url: item.link.trim(),
        publishedAt: parseDate(item.isoDate, item.pubDate),
        source: source.name,
      });
    }
    return items;
  }

  async fetchFeed(source: RSSSource, options: FetchOptions = { maxAgeDays: 30 }): Promise<RSSFeedItem[]> {
    if (!source.enabled) return [];
    const oldestAllowed = Date.now() - options.maxAgeDays * DAY;
    const items: RSSFeedItem[] = [];
    try {
      const first = await this.fetchPage(source, source.url).catch(async (error: unknown) => {
        console.warn(`⚠️ ${source.name}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}; retrying once`);
        await new Promise((resolve) => setTimeout(resolve, 5000));
        return this.fetchPage(source, source.url);
      });
      items.push(...first);
      if (source.paged && options.backfillDays) {
        const backfillUntil = Date.now() - options.backfillDays * DAY;
        for (let page = 2; page <= MAX_BACKFILL_PAGES; page++) {
          const oldest = Math.min(...items.map((i) => i.publishedAt.getTime()));
          if (oldest <= backfillUntil) break;
          const next = await this.fetchPage(source, pageUrl(source.url, page)).catch(() => []);
          const fresh = next.filter((n) => !items.some((i) => i.url === n.url));
          if (fresh.length === 0) break;
          items.push(...fresh);
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`❌ ${source.name}: feed fetch failed after retry — ${message.split('\n')[0]}`);
      return [];
    }
    const recent = items.filter((i) => i.publishedAt.getTime() >= oldestAllowed);
    const skipped = items.length - recent.length;
    console.log(`✅ ${source.name}: ${recent.length} items${options.backfillDays ? ' (backfill)' : ''}${skipped ? `, ${skipped} older than ${options.maxAgeDays}d skipped` : ''}`);
    return recent;
  }

  async fetchAllFeeds(options: { maxAgeDays: number; backfillSources?: Set<string>; backfillDays?: number }): Promise<RSSFeedItem[]> {
    const results = await Promise.all(
      RSS_SOURCES.map((source) =>
        this.fetchFeed(source, {
          maxAgeDays: options.maxAgeDays,
          backfillDays: options.backfillSources?.has(source.name) ? options.backfillDays : undefined,
        })
      )
    );
    return results.flat();
  }
}
