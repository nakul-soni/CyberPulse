import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findTerm } from '../src/knowledge/glossary';
import { conceptQuestion, generateStoryQuiz } from '../src/lib/quiz';
import { describeInterval, isMature, NEW_CARD, schedule } from '../src/lib/spaced-repetition';
import type { StoryAnalysis, VulnerabilityDto } from '../src/lib/types';

const NOW = new Date('2026-11-27T12:00:00Z');
const DAY = 86400000;

describe('spaced repetition', () => {
  it('spaces successful reviews out: 1 day, 3 days, then by ease', () => {
    const first = schedule(NEW_CARD, 'good', NOW);
    assert.equal(first.intervalDays, 1);
    const second = schedule(first, 'good', NOW);
    assert.equal(second.intervalDays, 3);
    const third = schedule(second, 'good', NOW);
    assert.equal(third.intervalDays, Math.round(3 * 2.5));
    assert.equal(third.dueAt.getTime(), NOW.getTime() + third.intervalDays * DAY);
  });

  it('brings forgotten cards back in 10 minutes and lowers ease', () => {
    const learned = schedule(schedule(NEW_CARD, 'good', NOW), 'good', NOW);
    const forgot = schedule(learned, 'again', NOW);
    assert.equal(forgot.repetitions, 0);
    assert.equal(forgot.lapses, 1);
    assert.equal(forgot.dueAt.getTime(), NOW.getTime() + 10 * 60 * 1000);
    assert.ok(forgot.ease < learned.ease);
  });

  it('never drops ease below the floor and caps intervals at a year', () => {
    let card = { ...NEW_CARD };
    for (let i = 0; i < 20; i++) card = schedule(card, 'again', NOW);
    assert.equal(card.ease, 1.3);
    let strong = { ...NEW_CARD, ease: 3, intervalDays: 300, repetitions: 10 };
    strong = schedule(strong, 'easy', NOW);
    assert.equal(strong.intervalDays, 365);
  });

  it('describes intervals and maturity', () => {
    assert.equal(describeInterval(0), 'in 10 minutes');
    assert.equal(describeInterval(1), 'tomorrow');
    assert.equal(describeInterval(60), 'in 2 months');
    assert.equal(isMature({ intervalDays: 21 }), true);
  });
});

const vuln = (overrides: Partial<VulnerabilityDto>): VulnerabilityDto => ({
  cveId: 'CVE-2026-19868',
  description: null,
  cvssScore: 7.5,
  cvssSeverity: 'HIGH',
  cvssVector: null,
  cvssVersion: '3.1',
  cvssSource: 'NVD',
  cvssFrom: null,
  cweIds: [],
  nvdStatus: null,
  nvdPublishedAt: null,
  kev: false,
  kevDateAdded: null,
  kevDueDate: null,
  kevRansomwareUse: null,
  kevVendor: null,
  kevProduct: null,
  kevName: null,
  kevRequiredAction: null,
  epss: null,
  epssPercentile: null,
  recordState: null,
  ssvcExploitation: null,
  ssvcAutomatable: null,
  ssvcTechnicalImpact: null,
  ssvcAssessedAt: null,
  ...overrides,
});

const analysis = (overrides: Partial<StoryAnalysis>): StoryAnalysis => ({
  version: 3,
  method: 'extractive',
  summary: '',
  summary_sentences: [],
  incident_type: 'vulnerability',
  audience: [],
  exploitation: { status: 'actively_exploited', evidence: 'The flaw is being actively exploited in the wild.' },
  records_affected: null,
  financial_loss: null,
  data_exposed: null,
  service_disruption: null,
  ransomware_attack: null,
  threat_actor: null,
  attack_vector: null,
  patch: null,
  recommended_actions: [],
  reading_minutes: 2,
  source_text: 'full_article',
  analyzed_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('quiz generator', () => {
  it('builds a concept question with the correct definition and 3 distractors', () => {
    const term = findTerm('mfa-fatigue');
    assert.ok(term);
    const q = conceptQuestion(term, 'seed');
    assert.equal(q.options.length, 4);
    assert.equal(q.options[q.answer], term.short);
    assert.equal(new Set(q.options).size, 4);
  });

  it('is deterministic per story and varies across stories', () => {
    const input = { incidentId: 'a', analysis: analysis({}), conceptSlugs: ['mfa-fatigue', 'kev'], vulnerabilities: [vuln({ kev: true })] };
    assert.deepEqual(generateStoryQuiz(input), generateStoryQuiz(input));
    const orders = new Set(['a', 'b', 'c', 'd', 'e'].map((id) => generateStoryQuiz({ ...input, incidentId: id })[0].options.join('|')));
    assert.ok(orders.size > 1);
  });

  it('asks about facts the article states, KEV meaning and the story type', () => {
    const quiz = generateStoryQuiz({ incidentId: 'x', analysis: analysis({}), conceptSlugs: ['mfa-fatigue'], vulnerabilities: [vuln({ kev: true })] });
    const keys = quiz.map((q) => q.key.split(':')[0]);
    assert.deepEqual(keys, ['concept', 'exploited', 'kev']);
    const exploited = quiz[1];
    assert.equal(exploited.options[exploited.answer], 'Yes, attackers are already exploiting it');
    assert.match(exploited.explanation, /actively exploited/);
  });

  it('falls back to a CVSS band question and skips unknown facts', () => {
    const quiz = generateStoryQuiz(
      { incidentId: 'y', analysis: analysis({ exploitation: { status: 'not_disclosed', evidence: null } }), conceptSlugs: [], vulnerabilities: [vuln({ cvssScore: 9.8 })] },
      5
    );
    const cvss = quiz.find((q) => q.key.startsWith('cvss:'));
    assert.ok(cvss);
    assert.equal(cvss.options[cvss.answer], 'Critical (9.0–10.0)');
    assert.ok(!quiz.some((q) => q.key.startsWith('exploited:')));
  });

  it('returns nothing to ask when a story has no data', () => {
    assert.deepEqual(generateStoryQuiz({ incidentId: 'z', analysis: null, conceptSlugs: [], vulnerabilities: [] }), []);
  });
});
