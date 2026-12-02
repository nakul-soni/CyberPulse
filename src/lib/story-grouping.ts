export interface GroupableStory {
  id: string;
  title: string;
  source: string;
  publishedAt: Date;
  cveIds: string[];
  actorSlug: string | null;
  riskScore: number | null;
  fullText: boolean;
}

export interface StoryGroup {
  primaryId: string;
  memberIds: string[];
}

const STOPWORDS = new Set(
  `a an the and or but of to in on at for from by with without into over under after before about as is are was were be been being has have had
  it its this that these those their them they he she his her you your we our us not no new says said say report reports reported
  how why what who when where which while amid via than more most just now still also may could can will would should up out off
  hackers hacker hacked hack attack attacks attacked attacker attackers cyberattack cyber security threat threats flaw flaws bug bugs
  vulnerability vulnerabilities exploit exploited exploits exploiting critical warns warn warning alert data breach breaches million
  users customers company companies firm firms group gang campaign campaigns malware ransomware update updates patch patches patched
  fix fixes fixed issue issues 2024 2025 2026 2027 week weekly day today year first major big top latest malicious supply chain served
  serve target targets targeted targeting hit hits steal steals stole stolen leak leaks leaked expose exposes exposed exposing deploy
  deploys deployed tied linked uses using use abuse abuses abused spread spreads spreading user device devices system systems network
  networks access accessed claim claims claimed confirm confirms confirmed disclose discloses disclosed reveal reveals revealed affected
  impact impacts impacted people info information personal customer account accounts researcher researchers expert experts find finds
  found discover discovers discovered news roundup newsletter part`.split(/\s+/)
);

const MAX_GAP_MS = 3 * 24 * 3600 * 1000;
const STRONG_SIMILARITY = 0.5;
const ENTITY_SIMILARITY = 0.4;
const RARE_TOKEN_MAX_DF = 6;
const MIN_SHARED = 2;

function stem(word: string): string {
  if (word.length > 5 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('es') && /(ss|sh|ch|x)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function titleTokens(title: string): string[] {
  const words = title
    .normalize('NFKC')
    .replace(/[’']s\b/g, '')
    .toLowerCase()
    .match(/cve-\d{4}-\d{4,7}|[a-z0-9][a-z0-9.+-]*[a-z0-9]|[a-z0-9]/g);
  if (!words) return [];
  const out = new Set<string>();
  for (const raw of words) {
    const word = raw.replace(/[.+-]+$/, '');
    if (word.length < 3 && !/^\d/.test(word)) continue;
    if (STOPWORDS.has(word)) continue;
    if (/^\d+$/.test(word) && word.length < 3) continue;
    out.add(stem(word));
  }
  return Array.from(out);
}

interface TokenIndex {
  tokens: Map<string, string[]>;
  idf: Map<string, number>;
  df: Map<string, number>;
}

function buildIndex(stories: GroupableStory[]): TokenIndex {
  const tokens = new Map<string, string[]>();
  const df = new Map<string, number>();
  for (const story of stories) {
    const list = titleTokens(story.title);
    tokens.set(story.id, list);
    for (const token of list) df.set(token, (df.get(token) ?? 0) + 1);
  }
  const total = Math.max(stories.length, 2);
  const idf = new Map(Array.from(df, ([token, count]) => [token, Math.log(1 + total / count)]));
  return { tokens, idf, df };
}

export function similarity(a: string[], b: string[], idf: Map<string, number>): { score: number; shared: string[] } {
  const setB = new Set(b);
  const shared = a.filter((t) => setB.has(t));
  const weight = (list: string[]) => list.reduce((sum, t) => sum + (idf.get(t) ?? 1), 0);
  const denominator = Math.sqrt(weight(a) * weight(b));
  return { score: denominator ? weight(shared) / denominator : 0, shared };
}

function cveRelation(a: GroupableStory, b: GroupableStory): 'specific' | 'shared' | 'different' | 'unknown' {
  if (a.cveIds.length === 0 || b.cveIds.length === 0) return 'unknown';
  if (!a.cveIds.some((id) => b.cveIds.includes(id))) return 'different';
  return a.cveIds.length <= 3 && b.cveIds.length <= 3 ? 'specific' : 'shared';
}

function sameStory(a: GroupableStory, b: GroupableStory, index: TokenIndex): boolean {
  if (a.source === b.source) return false;
  if (Math.abs(a.publishedAt.getTime() - b.publishedAt.getTime()) > MAX_GAP_MS) return false;
  if (a.actorSlug && b.actorSlug && a.actorSlug !== b.actorSlug) return false;
  const cves = cveRelation(a, b);
  if (cves === 'different') return false;
  const { score, shared } = similarity(index.tokens.get(a.id) ?? [], index.tokens.get(b.id) ?? [], index.idf);
  if (cves === 'specific') return score >= 0.2;
  if (shared.length < MIN_SHARED) return false;
  if (score >= STRONG_SIMILARITY) return true;
  return score >= ENTITY_SIMILARITY && shared.some((t) => (index.df.get(t) ?? 0) <= RARE_TOKEN_MAX_DF && !/^\d+$/.test(t));
}

function rank(a: GroupableStory, b: GroupableStory): number {
  return (
    (b.riskScore ?? -1) - (a.riskScore ?? -1) ||
    Number(b.fullText) - Number(a.fullText) ||
    a.publishedAt.getTime() - b.publishedAt.getTime() ||
    a.id.localeCompare(b.id)
  );
}

export function groupStories(stories: GroupableStory[]): StoryGroup[] {
  const ordered = [...stories].sort((a, b) => a.publishedAt.getTime() - b.publishedAt.getTime() || a.id.localeCompare(b.id));
  const index = buildIndex(ordered);
  const groups: GroupableStory[][] = [];

  for (const story of ordered) {
    let best: { group: GroupableStory[]; links: number } | null = null;
    for (const group of groups) {
      const latest = group[group.length - 1];
      if (story.publishedAt.getTime() - latest.publishedAt.getTime() > MAX_GAP_MS) continue;
      if (group.some((member) => member.source === story.source)) continue;
      const links = group.filter((member) => sameStory(story, member, index)).length;
      if (links === 0 || links * 2 < group.length) continue;
      if (!best || links > best.links) best = { group, links };
    }
    if (best) best.group.push(story);
    else groups.push([story]);
  }

  return groups
    .filter((group) => group.length > 1)
    .map((group) => {
      const sorted = [...group].sort(rank);
      return { primaryId: sorted[0].id, memberIds: sorted.map((s) => s.id) };
    });
}
