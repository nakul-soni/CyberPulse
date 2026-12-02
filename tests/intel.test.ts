import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { matchBreaches, type BreachCandidate, type StoryForBreach } from '../src/agents/breach-intel-agent';
import { parseVictims } from '../src/agents/ransomware-intel-agent';
import { RiskSeverityAgent } from '../src/agents/risk-severity-agent';
import { parseCveRecord, type CveRecordJson } from '../src/agents/vulnerability-intel-agent';
import { actorForGroup, victimKeyName, victimMentionedIn } from '../src/lib/leak-site';
import { generateStoryQuiz } from '../src/lib/quiz';
import { groupStories, type GroupableStory } from '../src/lib/story-grouping';
import type { VulnerabilityDto } from '../src/lib/types';

const DAY = 86400000;

const vuln = (overrides: Partial<VulnerabilityDto>): VulnerabilityDto => ({
  cveId: 'CVE-2026-1000',
  description: null,
  cvssScore: null,
  cvssSeverity: null,
  cvssVector: null,
  cvssVersion: null,
  cvssSource: null,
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

describe('CVE.org record parsing', () => {
  const record: CveRecordJson = {
    cveMetadata: { state: 'PUBLISHED' },
    containers: {
      cna: {
        providerMetadata: { shortName: 'paloalto' },
        descriptions: [{ lang: 'en', value: 'Command injection in GlobalProtect.' }],
        metrics: [{ format: 'CVSS', cvssV4_0: { baseScore: 10, baseSeverity: 'CRITICAL', vectorString: 'CVSS:4.0/AV:N' } }, { cvssV3_1: { baseScore: 9.8, baseSeverity: 'CRITICAL', vectorString: 'CVSS:3.1/AV:N/AC:L' } }],
        problemTypes: [{ descriptions: [{ cweId: 'CWE-77', description: 'CWE-77 Command Injection' }] }],
      },
      adp: [
        {
          providerMetadata: { shortName: 'CISA-ADP' },
          metrics: [
            { other: { type: 'ssvc', content: { timestamp: '2024-04-17T04:00:13Z', options: [{ Exploitation: 'active' }, { Automatable: 'yes' }, { 'Technical Impact': 'total' }] } } },
            { other: { type: 'kev', content: { dateAdded: '2024-04-12' } } },
          ],
        },
      ],
    },
  };

  it('reads the CNA score (preferring CVSS 3.1), CWE and CISA SSVC', () => {
    const parsed = parseCveRecord(record);
    assert.equal(parsed.state, 'PUBLISHED');
    assert.deepEqual(parsed.cvss, { score: 9.8, severity: 'CRITICAL', vector: 'CVSS:3.1/AV:N/AC:L', version: '3.1', source: 'CNA (paloalto)' });
    assert.deepEqual(parsed.cweIds, ['CWE-77']);
    assert.equal(parsed.ssvc?.exploitation, 'active');
    assert.equal(parsed.ssvc?.automatable, 'yes');
    assert.equal(parsed.ssvc?.technicalImpact, 'total');
    assert.equal(parsed.description, 'Command injection in GlobalProtect.');
  });

  it('falls back to the CISA ADP score and reports no SSVC when CISA has not assessed it', () => {
    const parsed = parseCveRecord({
      containers: {
        cna: { providerMetadata: { shortName: 'acme' } },
        adp: [{ providerMetadata: { shortName: 'CISA-ADP' }, metrics: [{ cvssV3_1: { baseScore: 7.5, baseSeverity: 'HIGH' } }] }],
      },
    });
    assert.equal(parsed.cvss?.source, 'CISA ADP');
    assert.equal(parsed.cvss?.score, 7.5);
    assert.equal(parsed.ssvc, null);
  });

  it('ignores SSVC values outside the published decision options', () => {
    const parsed = parseCveRecord({
      containers: { adp: [{ providerMetadata: { shortName: 'CISA-ADP' }, metrics: [{ other: { type: 'ssvc', content: { options: [{ Exploitation: 'maybe' }] } } }] }] },
    });
    assert.equal(parsed.ssvc?.exploitation, null);
  });
});

describe('severity from CISA SSVC', () => {
  const agent = new RiskSeverityAgent();

  it('rates an SSVC-active CVE with total impact at 90 when it is not in KEV yet', () => {
    const result = agent.assess(null, [vuln({ ssvcExploitation: 'active', ssvcTechnicalImpact: 'total' })]);
    assert.equal(result.riskScore, 90);
    assert.equal(result.factors[0].source, 'CISA SSVC');
  });

  it('lets KEV speak instead of SSVC when both apply', () => {
    const result = agent.assess(null, [vuln({ kev: true, ssvcExploitation: 'active' })]);
    assert.ok(!result.factors.some((f) => f.source === 'CISA SSVC'));
    assert.equal(result.riskScore, 85);
  });

  it('labels a score taken from the CVE record rather than NVD', () => {
    const result = agent.assess(null, [vuln({ cvssScore: 8.1, cvssSource: 'CNA (acme)', cvssFrom: 'cve_record' })]);
    assert.equal(result.factors[0].source, 'CVE record');
    assert.equal(result.riskScore, 81);
    const nvdListed = agent.assess(null, [vuln({ cvssScore: 8.1, cvssSource: 'audit@patchstack.com', cvssFrom: 'nvd' })]);
    assert.equal(nvdListed.factors[0].source, 'NVD');
  });

  it('gives public proof-of-concept code 55 points', () => {
    assert.equal(agent.assess(null, [vuln({ ssvcExploitation: 'poc' })]).riskScore, 55);
  });
});

describe('Have I Been Pwned matching', () => {
  const breach = (overrides: Partial<BreachCandidate>): BreachCandidate => ({
    name: 'AfD',
    title: 'AfD',
    domain: 'afd.de',
    breachDate: new Date('2026-09-09'),
    addedAt: new Date('2026-10-27'),
    isFabricated: false,
    isSpamList: false,
    isStealerLog: false,
    ...overrides,
  });
  const story = (overrides: Partial<StoryForBreach>): StoryForBreach => ({
    id: 's1',
    title: 'Attack on email hosting provider for German far right party AfD exposed 345k accounts',
    publishedAt: new Date('2026-10-27'),
    incidentType: 'data_breach',
    reportsDataLoss: true,
    ...overrides,
  });

  it('matches the organisation named in a breach headline inside the date window', () => {
    assert.deepEqual(matchBreaches([story({})], [breach({})]), [{ incidentId: 's1', breachName: 'AfD', matchedOn: 'name' }]);
  });

  it('needs whole words and exact case for short names', () => {
    const arte = breach({ name: 'ARTE', title: 'ARTE', domain: 'arte.tv', breachDate: new Date('2026-11-11'), addedAt: new Date('2026-12-02') });
    const stories = [
      story({ id: 'a', title: 'Hackers adopt ARTEX AI framework', publishedAt: new Date('2026-11-26') }),
      story({ id: 'b', title: 'New Balance Japan breach after KARTE cyberattack', publishedAt: new Date('2026-11-30') }),
      story({ id: 'c', title: 'Arte says nothing', publishedAt: new Date('2026-11-30') }),
      story({ id: 'd', title: 'ARTE confirms breach of viewer accounts', publishedAt: new Date('2026-11-30') }),
    ];
    assert.deepEqual(matchBreaches(stories, [arte]).map((m) => m.incidentId), ['d']);
  });

  it('skips stories outside the breach window, non-breach stories, and fabricated or spam lists', () => {
    assert.equal(matchBreaches([story({ publishedAt: new Date('2025-01-01') })], [breach({})]).length, 0);
    assert.equal(matchBreaches([story({ incidentType: 'vulnerability', reportsDataLoss: false })], [breach({})]).length, 0);
    assert.equal(matchBreaches([story({})], [breach({ isFabricated: true })]).length, 0);
    assert.equal(matchBreaches([story({})], [breach({ isSpamList: true })]).length, 0);
  });

  it('can match on the breached domain', () => {
    const matches = matchBreaches([story({ title: 'Data from decathlon.fr shoppers leaked', publishedAt: new Date('2026-11-25') })], [breach({ name: 'Decathlon', title: 'Decathlon SAS Group', domain: 'decathlon.fr', breachDate: new Date('2026-11-22'), addedAt: new Date('2026-11-29') })]);
    assert.deepEqual(matches.map((m) => m.matchedOn), ['domain']);
  });
});

describe('ransomware leak sites', () => {
  it('maps leak-site group names to known actors without false aliases', () => {
    assert.equal(actorForGroup('lockbit5')?.slug, 'lockbit');
    assert.equal(actorForGroup('incransom')?.slug, 'inc-ransom');
    assert.equal(actorForGroup('qilin')?.slug, 'qilin');
    assert.equal(actorForGroup('medusalocker'), null);
    assert.equal(actorForGroup('N0n'), null);
  });

  it('parses the dataset, drops old and incomplete rows, and cleans sectors', () => {
    const rows = parseVictims(
      [
        { post_title: 'Acme Corp', group_name: 'akira', discovered: '2026-11-30T10:00:00Z', published: '2026-11-29T00:00:00Z', country: 'US', activity: 'Not Found' },
        { post_title: 'Acme Corp', group_name: 'akira', discovered: '2026-11-30T10:00:00Z', published: '2026-11-29T00:00:00Z', country: 'US', activity: 'Not Found' },
        { post_title: 'Old Victim', group_name: 'akira', discovered: '2025-01-01T00:00:00Z' },
        { post_title: '', group_name: 'akira', discovered: '2026-11-30T10:00:00Z' },
        { post_title: 'Beta GmbH', group_name: 'qilin', discovered: '2026-11-30T10:00:00Z', country: 'Germany', activity: 'Manufacturing' },
      ],
      new Date('2026-06-01')
    );
    assert.equal(rows.length, 2);
    assert.equal(rows[0].sector, null);
    assert.equal(rows[1].country, null);
    assert.equal(rows[1].sector, 'Manufacturing');
  });

  it('matches victims named in a headline, ignoring legal suffixes and short names', () => {
    assert.equal(victimKeyName('The Kroger Co.'), 'The Kroger');
    assert.equal(victimMentionedIn('Williams-Sonoma, Inc.', 'Williams-Sonoma confirms data theft by ransomware gang'), true);
    assert.equal(victimMentionedIn('Zillow Group', 'Zillow Group says hackers stole files'), true);
    assert.equal(victimMentionedIn('Zillow Group', 'Zillow outage blamed on a bug'), false);
    assert.equal(victimMentionedIn('Acme', 'Acme hit by ransomware'), false);
    assert.equal(victimMentionedIn('Booking Ltd', 'Booking.com phishing wave'), false);
    assert.equal(victimMentionedIn('victim', 'FIFA Says It Has Been Victim of a Cyberattack'), false);
    assert.equal(victimMentionedIn('WARNING', 'ICO Issues GTA 6 Scam Warning'), false);
    assert.equal(victimMentionedIn('maersk', 'Maersk Reveals Data Breach as Extortion Group Demands $5m'), true);
    assert.equal(victimMentionedIn('Kroger', 'Shoppers worry as kroger outage drags on'), false);
  });
});

describe('grouping the same event across outlets', () => {
  const at = (offsetDays: number): Date => new Date(Date.UTC(2026, 10, 25) + offsetDays * DAY);
  const story = (id: string, title: string, source: string, offsetDays = 0, extra: Partial<GroupableStory> = {}): GroupableStory => ({
    id,
    title,
    source,
    publishedAt: at(offsetDays),
    cveIds: [],
    actorSlug: null,
    riskScore: 50,
    fullText: true,
    ...extra,
  });
  const background = Array.from({ length: 40 }, (_, i) => story(`bg${i}`, `Unrelated story number ${i} about topic${i} and widget${i}`, `Outlet ${i % 5}`, (i % 9) - 4));

  it('groups one event reported by several outlets and picks the highest-rated as primary', () => {
    const stories = [
      story('a', '1Password customer data stolen after employee GitHub account breach', 'BleepingComputer'),
      story('b', '1Password Hacked, Customer Data and Source Code Stolen in GitHub Account Breach', 'The Hacker News', 1, { riskScore: 72 }),
      story('c', '1Password breached through hijacked employee GitHub account', 'Help Net Security', 1),
      ...background,
    ];
    const groups = groupStories(stories);
    assert.equal(groups.length, 1);
    assert.deepEqual([...groups[0].memberIds].sort(), ['a', 'b', 'c']);
    assert.equal(groups[0].primaryId, 'b');
  });

  it('never groups two stories from the same outlet or stories about different CVEs', () => {
    const stories = [
      story('k1', 'CISA Adds One Known Exploited Vulnerability to Catalog', 'CISA Advisories', 0, { cveIds: ['CVE-2026-1'] }),
      story('k2', 'CISA Adds One Known Exploited Vulnerability to Catalog', 'CISA Advisories', 1, { cveIds: ['CVE-2026-2'] }),
      story('k3', 'U.S. CISA adds Apple flaw to its Known Exploited Vulnerabilities catalog', 'Security Affairs', 1, { cveIds: ['CVE-2026-3'] }),
      ...background,
    ];
    assert.deepEqual(groupStories(stories), []);
  });

  it('keeps events apart when they are days apart or name different actors', () => {
    const stories = [
      story('x', 'Drupal warns of new site takeover flaw exploited in attacks', 'BleepingComputer'),
      story('y', 'Drupal warns of new site takeover flaw exploited in attacks', 'SecurityWeek', 6),
      story('p', 'Qilin ransomware hits Acme hospital network', 'The Record', 0, { actorSlug: 'qilin' }),
      story('q', 'Akira ransomware hits Acme hospital network', 'The Register', 0, { actorSlug: 'akira' }),
      ...background,
    ];
    assert.deepEqual(groupStories(stories), []);
  });
});

describe('SSVC quiz question', () => {
  it('asks what "automatable" means when CISA has assessed a CVE in the story', () => {
    const quiz = generateStoryQuiz({ incidentId: 'q', analysis: null, conceptSlugs: [], vulnerabilities: [vuln({ ssvcAutomatable: 'yes' })] }, 5);
    const question = quiz.find((q) => q.key.startsWith('ssvc:'));
    assert.ok(question);
    assert.equal(question.options[question.answer], 'Attackers can script the attack and hit many targets quickly');
    assert.equal(question.conceptSlug, 'ssvc');
  });
});
