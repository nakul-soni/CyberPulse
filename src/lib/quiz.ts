import { ATTACK_EXPLAINERS } from '../knowledge/attack-types';
import { findTerm, GLOSSARY, type GlossaryTerm } from '../knowledge/glossary';
import type { IncidentType, StoryAnalysis, VulnerabilityDto } from './types';
import { INCIDENT_TYPE_LABELS } from './types';

export interface QuizQuestion {
  key: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  conceptSlug: string | null;
}

export interface QuizInput {
  incidentId: string;
  analysis: StoryAnalysis | null;
  conceptSlugs: string[];
  vulnerabilities: VulnerabilityDto[];
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function multipleChoice(key: string, prompt: string, correct: string, distractors: string[], explanation: string, conceptSlug: string | null, seed: string): QuizQuestion {
  const random = seeded(hash(seed + key));
  const options = shuffle([correct, ...distractors.slice(0, 3)], random);
  return { key, prompt, options, answer: options.indexOf(correct), explanation, conceptSlug };
}

function pickDistractorTerms(term: GlossaryTerm, seed: string): GlossaryTerm[] {
  const random = seeded(hash(`${seed}:${term.slug}`));
  const sameCategory = GLOSSARY.filter((t) => t.slug !== term.slug && t.category === term.category && !term.related.includes(t.slug));
  const others = GLOSSARY.filter((t) => t.slug !== term.slug && t.category !== term.category);
  return [...shuffle(sameCategory, random), ...shuffle(others, random)].slice(0, 3);
}

export function conceptQuestion(term: GlossaryTerm, seed: string): QuizQuestion {
  return multipleChoice(
    `concept:${term.slug}`,
    `What does “${term.term}” mean?`,
    term.short,
    pickDistractorTerms(term, seed).map((t) => t.short),
    term.analogy ? `${term.short} ${term.analogy}` : term.short,
    term.slug,
    seed
  );
}

const EXPLOITATION_OPTIONS = ['Yes, attackers are already exploiting it', 'No, the article says it has not been exploited', 'A proof-of-concept exists, but no attacks are reported', 'The article doesn’t say'];

function exploitationQuestion(input: QuizInput, analysis: StoryAnalysis): QuizQuestion | null {
  const index = { actively_exploited: 0, not_exploited: 1, proof_of_concept: 2, not_disclosed: 3 }[analysis.exploitation.status];
  if (analysis.exploitation.status === 'not_disclosed') return null;
  return {
    key: `exploited:${input.incidentId}`,
    prompt: 'According to the article, is this being exploited by attackers?',
    options: EXPLOITATION_OPTIONS,
    answer: index,
    explanation: analysis.exploitation.evidence ? `The article says: “${analysis.exploitation.evidence}”` : EXPLOITATION_OPTIONS[index],
    conceptSlug: 'exploit',
  };
}

function kevQuestion(input: QuizInput): QuizQuestion | null {
  const kev = input.vulnerabilities.find((v) => v.kev);
  if (!kev) return null;
  return multipleChoice(
    `kev:${kev.cveId}`,
    `CISA added ${kev.cveId} to its KEV catalog. What does that tell you?`,
    'Attackers are confirmed to be exploiting it in real attacks',
    ['It has the maximum CVSS score of 10.0', 'No patch is available yet', 'It only affects US government systems'],
    'KEV = Known Exploited Vulnerabilities. CISA lists a CVE there when there is reliable evidence of real-world exploitation, which makes it a "patch first" item regardless of its CVSS score.',
    'kev',
    input.incidentId
  );
}

const BANDS: Array<[string, number]> = [
  ['Critical (9.0–10.0)', 9],
  ['High (7.0–8.9)', 7],
  ['Medium (4.0–6.9)', 4],
  ['Low (0.1–3.9)', 0.1],
];

function cvssQuestion(input: QuizInput): QuizQuestion | null {
  const scored = input.vulnerabilities.find((v) => v.cvssScore != null && v.cvssScore > 0);
  if (!scored || scored.cvssScore == null) return null;
  const score = scored.cvssScore;
  const correct = BANDS.find(([, min]) => score >= min)?.[0] ?? BANDS[3][0];
  return {
    key: `cvss:${scored.cveId}`,
    prompt: `${scored.cveId} has a CVSS score of ${score.toFixed(1)}. Which severity band is that?`,
    options: BANDS.map(([label]) => label),
    answer: BANDS.findIndex(([label]) => label === correct),
    explanation: 'CVSS bands: 9.0–10.0 critical, 7.0–8.9 high, 4.0–6.9 medium, 0.1–3.9 low. The score measures how bad exploitation could be, not whether it is happening.',
    conceptSlug: 'cvss',
  };
}

const AUTOMATABLE_ANSWERS = {
  yes: 'Attackers can script the attack and hit many targets quickly',
  no: 'Each attack takes manual effort, so mass exploitation is harder',
};

function ssvcQuestion(input: QuizInput): QuizQuestion | null {
  const vuln = input.vulnerabilities.find((v) => v.ssvcAutomatable);
  if (!vuln || !vuln.ssvcAutomatable) return null;
  const correct = AUTOMATABLE_ANSWERS[vuln.ssvcAutomatable];
  const opposite = AUTOMATABLE_ANSWERS[vuln.ssvcAutomatable === 'yes' ? 'no' : 'yes'];
  return multipleChoice(
    `ssvc:${vuln.cveId}`,
    `CISA’s SSVC assessment marks ${vuln.cveId} as “Automatable: ${vuln.ssvcAutomatable}”. What does that mean?`,
    correct,
    [opposite, 'Vendors will patch it automatically for every user', 'It can only be exploited with physical access to the device'],
    'In SSVC, “Automatable” asks whether an attacker can reliably script the first steps of an attack (find targets, exploit, take control) across many systems. “Yes” makes mass exploitation realistic, so patching becomes more urgent.',
    'ssvc',
    input.incidentId
  );
}

function typeQuestion(input: QuizInput, analysis: StoryAnalysis): QuizQuestion | null {
  if (analysis.incident_type === 'other') return null;
  const correct = INCIDENT_TYPE_LABELS[analysis.incident_type];
  const pool = (Object.keys(INCIDENT_TYPE_LABELS) as IncidentType[]).filter((t) => t !== analysis.incident_type && t !== 'other' && t !== 'research');
  const random = seeded(hash(`type:${input.incidentId}`));
  const distractors = shuffle(pool, random).slice(0, 3).map((t) => INCIDENT_TYPE_LABELS[t]);
  return multipleChoice(
    `type:${input.incidentId}`,
    'What kind of incident is this story mainly about?',
    correct,
    distractors,
    `${ATTACK_EXPLAINERS[analysis.incident_type].title}: ${ATTACK_EXPLAINERS[analysis.incident_type].oneLiner}`,
    ATTACK_EXPLAINERS[analysis.incident_type].concepts[0] ?? null,
    input.incidentId
  );
}

export function generateStoryQuiz(input: QuizInput, limit = 3): QuizQuestion[] {
  const candidates: Array<QuizQuestion | null> = [];
  const terms = input.conceptSlugs.map((slug) => findTerm(slug)).filter((t): t is GlossaryTerm => Boolean(t));
  const preferred = terms.find((t) => t.level !== 'beginner') ?? terms[0];
  if (preferred) candidates.push(conceptQuestion(preferred, input.incidentId));
  if (input.analysis) candidates.push(exploitationQuestion(input, input.analysis));
  candidates.push(kevQuestion(input) ?? cvssQuestion(input));
  if (input.analysis) candidates.push(typeQuestion(input, input.analysis));
  candidates.push(ssvcQuestion(input));
  const second = terms.find((t) => t !== preferred);
  if (second) candidates.push(conceptQuestion(second, input.incidentId));
  return candidates.filter((q): q is QuizQuestion => q !== null).slice(0, limit);
}
