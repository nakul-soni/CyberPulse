export function normalizeForMatch(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/…/g, '...')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

const MULTIPLIERS: Record<string, number> = {
  thousand: 1e3,
  k: 1e3,
  million: 1e6,
  m: 1e6,
  mn: 1e6,
  billion: 1e9,
  bn: 1e9,
  b: 1e9,
};

export function parseAmount(digits: string, unit?: string): number {
  const base = parseFloat(digits.replace(/,/g, ''));
  if (!Number.isFinite(base)) return NaN;
  return base * (unit ? MULTIPLIERS[unit.toLowerCase()] ?? 1 : 1);
}

export function numbersInText(text: string): number[] {
  const out: number[] = [];
  const pattern = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(thousand|million|billion|mn|bn|[kmb])?\b/gi;
  for (const match of text.matchAll(pattern)) {
    const value = parseAmount(match[1], match[2]);
    if (Number.isFinite(value)) out.push(value);
  }
  return out;
}

const BOILERPLATE =
  /\b(subscribe|newsletter|sign up|follow us|click here|read more|also read|related:|sponsored|advertisement|webinar|register now|download (?:the|our) (?:report|guide|whitepaper)|cookie|all rights reserved|photo credit|image credit|image:|source: shutterstock|getty images|share this article|join our|on linkedin|on x \(|on twitter|on facebook|on bluesky|on mastodon|contact us at|tip us off)\b|©/i;

const ABBREVIATIONS = /\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|inc|ltd|corp|co|no|u\.s|u\.k|st|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.$/i;

export interface Sentence {
  text: string;
  index: number;
  paragraph: number;
}

function isHeading(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 4) return true;
  if (/[.!?:"”)]$/.test(trimmed)) return false;
  return trimmed.split(/\s+/).length <= 14;
}

export function splitSentences(text: string): Sentence[] {
  const sentences: Sentence[] = [];
  const paragraphs = text
    .replace(/\r/g, '')
    .split(/\n+/)
    .map((p) => p.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);

  paragraphs.forEach((paragraph, p) => {
    if (isHeading(paragraph)) return;
    const pieces = paragraph.split(/(?<=[.!?]["”')]?)\s+(?=["“'(]?[A-Z0-9])/);
    let buffer = '';
    for (const piece of pieces) {
      buffer = buffer ? `${buffer} ${piece}` : piece;
      if (ABBREVIATIONS.test(buffer)) continue;
      const clean = buffer.trim();
      buffer = '';
      if (clean.length < 40 || clean.length > 450) continue;
      if (BOILERPLATE.test(clean)) continue;
      if (!/[a-z]/.test(clean)) continue;
      sentences.push({ text: clean, index: sentences.length, paragraph: p });
    }
    if (buffer.trim().length >= 40 && !BOILERPLATE.test(buffer)) {
      sentences.push({ text: buffer.trim(), index: sentences.length, paragraph: p });
    }
  });
  return sentences;
}

const STOPWORDS = new Set(
  'the a an and or of to in on for with by from at as is are was were be been being that this these those it its their they them has have had said says say will would can could may might not but also more most than into over about after before which who whom what when where while how all any some such other new one two its our your his her we you he she there here up out just only very'.split(' ')
);

export function contentWords(text: string): string[] {
  return (normalizeForMatch(text).match(/[a-z0-9][a-z0-9-]*/g) ?? []).filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
