import { ATTACK_EXPLAINERS } from '../knowledge/attack-types';
import { GLOSSARY } from '../knowledge/glossary';
import { findActorBySlug } from '../knowledge/threat-actors';
import { splitSentences } from '../lib/text';
import type { ConceptLink, IncidentType } from '../lib/types';

const MAX_CONCEPTS = 8;

export interface TaggerInput {
  title: string;
  text: string;
  incidentType: IncidentType;
  actorSlug: string | null;
  hasCves: boolean;
  hasKev: boolean;
  hasEpssSignal: boolean;
}

function globalPattern(pattern: RegExp): RegExp {
  return new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
}

export class ConceptTaggerAgent {
  tag(input: TaggerInput): ConceptLink[] {
    const sentences = [input.title, ...splitSentences(input.text).map((s) => s.text)];
    const scores = new Map<string, { score: number; evidence: string | null }>();

    for (const term of GLOSSARY) {
      const pattern = globalPattern(term.match);
      const titleHits = (input.title.match(pattern) ?? []).length;
      const textHits = (input.text.match(pattern) ?? []).length;
      if (titleHits + textHits < (term.minHits ?? 1)) continue;
      const evidence = sentences.find((s) => term.match.test(s)) ?? null;
      scores.set(term.slug, { score: titleHits * 3 + textHits, evidence });
    }

    const boost = (slug: string, amount: number) => {
      const current = scores.get(slug);
      scores.set(slug, { score: (current?.score ?? 0) + amount, evidence: current?.evidence ?? null });
    };

    const primary = ATTACK_EXPLAINERS[input.incidentType]?.concepts[0];
    if (primary && input.incidentType !== 'other') boost(primary, 6);
    if (input.hasCves) {
      boost('cve', 4);
      boost('cvss', 3);
    }
    if (input.hasKev) boost('kev', 6);
    if (input.hasEpssSignal) boost('epss', 3);
    const actor = input.actorSlug ? findActorBySlug(input.actorSlug) : null;
    if (actor?.kind === 'nation-state') boost('apt', 4);
    if (actor?.kind === 'ransomware') boost('raas', 2);

    return Array.from(scores.entries())
      .sort((a, b) => b[1].score - a[1].score)
      .slice(0, MAX_CONCEPTS)
      .map(([slug, { evidence }]) => ({ slug, evidence: evidence ? evidence.slice(0, 500) : null }));
  }
}
