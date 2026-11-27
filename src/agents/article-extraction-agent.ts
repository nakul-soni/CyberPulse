import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import robotsParser from 'robots-parser';
import { fetchWithTimeout, readTextLimited, USER_AGENT } from '../lib/http';

const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_TEXT_CHARS = 40000;
const MIN_ARTICLE_CHARS = 600;

type Robots = ReturnType<typeof robotsParser>;

export type ExtractionResult =
  | { ok: true; text: string }
  | { ok: false; reason: string };

export function cleanText(text: string): string {
  return text
    .replace(/ /g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*/g, '\n\n')
    .trim();
}

export function extractMainText(html: string, url: string): string | null {
  const { document } = parseHTML(html);
  const base = document.createElement('base');
  base.setAttribute('href', url);
  document.head?.appendChild(base);
  const article = new Readability(document as unknown as Document, { charThreshold: 300 }).parse();
  const structured = article?.content ? blocksToText(article.content) : '';
  const text = structured.length >= MIN_ARTICLE_CHARS ? structured : article?.textContent ? cleanText(article.textContent) : '';
  return text.length >= MIN_ARTICLE_CHARS ? text.slice(0, MAX_TEXT_CHARS) : null;
}

const BLOCKS = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, pre, td';
const SKIP = 'figcaption, figure, aside, nav, footer, form, script, style, noscript';

export function blocksToText(html: string): string {
  const { document } = parseHTML(`<!doctype html><html><body>${html}</body></html>`);
  document.querySelectorAll(SKIP).forEach((el) => el.remove());
  const lines: string[] = [];
  for (const el of Array.from(document.querySelectorAll(BLOCKS))) {
    if (el.querySelector(BLOCKS)) continue;
    const line = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (line) lines.push(line);
  }
  return lines.join('\n\n');
}

export class ArticleExtractionAgent {
  private robotsCache = new Map<string, Promise<Robots | null>>();

  private loadRobots(origin: string): Promise<Robots | null> {
    let cached = this.robotsCache.get(origin);
    if (!cached) {
      const robotsUrl = `${origin}/robots.txt`;
      cached = fetchWithTimeout(robotsUrl, {}, 8000)
        .then(async (res) => (res.ok ? robotsParser(robotsUrl, await readTextLimited(res, 512 * 1024)) : null))
        .catch(() => null);
      this.robotsCache.set(origin, cached);
    }
    return cached;
  }

  async extract(url: string): Promise<ExtractionResult> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return { ok: false, reason: 'invalid url' };
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return { ok: false, reason: 'unsupported protocol' };

    const robots = await this.loadRobots(parsed.origin);
    if (robots && robots.isAllowed(url, USER_AGENT) === false) return { ok: false, reason: 'disallowed by robots.txt' };

    try {
      const res = await fetchWithTimeout(url, { headers: { Accept: 'text/html,application/xhtml+xml' }, redirect: 'follow' }, 20000);
      if (!res.ok) return { ok: false, reason: `HTTP ${res.status}` };
      const type = res.headers.get('content-type') || '';
      if (!type.includes('html')) return { ok: false, reason: `unexpected content-type ${type}` };
      const html = await readTextLimited(res, MAX_HTML_BYTES);
      const text = extractMainText(html, res.url || url);
      return text ? { ok: true, text } : { ok: false, reason: 'no article body found' };
    } catch (error: unknown) {
      return { ok: false, reason: error instanceof Error ? error.message : String(error) };
    }
  }
}
