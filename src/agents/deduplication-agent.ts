import { createHash } from 'crypto';
import { prisma } from '../lib/db';
import type { RSSFeedItem } from './news-ingestion-agent';

const TRACKING_PARAMS = /^(utm_[a-z]+|ref|ref_src|source|fbclid|gclid|mc_cid|mc_eid|guccounter)$/i;

export class DeduplicationAgent {
  normalizeUrl(raw: string): string {
    try {
      const url = new URL(raw.trim());
      url.hash = '';
      for (const key of Array.from(url.searchParams.keys())) {
        if (TRACKING_PARAMS.test(key)) url.searchParams.delete(key);
      }
      if (url.pathname.length > 1 && url.pathname.endsWith('/')) url.pathname = url.pathname.slice(0, -1);
      return url.toString();
    } catch {
      return raw.trim();
    }
  }

  generateContentHash(title: string, description?: string): string {
    const content = `${title.toLowerCase().trim()}\n${(description || '').toLowerCase().trim()}`;
    return createHash('sha256').update(content).digest('hex');
  }

  async filterNew(items: RSSFeedItem[]): Promise<{ fresh: Array<RSSFeedItem & { contentHash: string }>; duplicates: number }> {
    const prepared = items.map((item) => ({
      ...item,
      url: this.normalizeUrl(item.url),
      contentHash: this.generateContentHash(item.title, item.description),
    }));

    const existing = prepared.length
      ? await prisma.incident.findMany({
          where: {
            OR: [
              { url: { in: prepared.map((p) => p.url) } },
              { contentHash: { in: prepared.map((p) => p.contentHash) } },
            ],
          },
          select: { url: true, contentHash: true },
        })
      : [];

    const seenUrls = new Set(existing.map((e) => e.url));
    const seenHashes = new Set(existing.map((e) => e.contentHash).filter((h): h is string => Boolean(h)));
    const fresh: Array<RSSFeedItem & { contentHash: string }> = [];
    let duplicates = 0;

    for (const item of prepared) {
      if (seenUrls.has(item.url) || seenHashes.has(item.contentHash)) {
        duplicates++;
        continue;
      }
      seenUrls.add(item.url);
      seenHashes.add(item.contentHash);
      fresh.push(item);
    }

    return { fresh, duplicates };
  }
}
