import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RiskSeverityAgent } from '../src/agents/risk-severity-agent';
import { pickCvss, extractCveIds } from '../src/agents/vulnerability-intel-agent';
import type { StoryAnalysis, VulnerabilityDto } from '../src/lib/types';

const vuln = (overrides: Partial<VulnerabilityDto>): VulnerabilityDto => ({
  cveId: 'CVE-2026-0001',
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

const analysis = (overrides: Partial<StoryAnalysis>): StoryAnalysis => ({
  version: 3,
  method: 'extractive',
  summary: '',
  summary_sentences: [],
  incident_type: 'other',
  audience: [],
  exploitation: { status: 'not_disclosed', evidence: null },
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

const agent = new RiskSeverityAgent();

describe('RiskSeverityAgent', () => {
  it('returns Unrated when there is no verified evidence', () => {
    assert.deepEqual(agent.assess(null, []), { severity: null, riskScore: null, factors: [] });
    assert.equal(agent.assess(analysis({}), []).severity, null);
  });

  it('uses CVSS from NVD directly', () => {
    const result = agent.assess(null, [vuln({ cvssScore: 7.5, cvssSeverity: 'HIGH' })]);
    assert.equal(result.severity, 'High');
    assert.equal(result.riskScore, 75);
    assert.equal(result.factors[0].source, 'NVD');
  });

  it('rates a KEV-listed critical CVE as Critical', () => {
    const result = agent.assess(null, [vuln({ cvssScore: 9.8, kev: true })]);
    assert.equal(result.severity, 'Critical');
    assert.equal(result.factors[0].source, 'CISA KEV');
  });

  it('does not let several medium signals add up into a higher tier', () => {
    const result = agent.assess(
      analysis({ exploitation: { status: 'actively_exploited', evidence: 'q' } }),
      [vuln({ cvssScore: 8.8, kev: true })]
    );
    assert.equal(result.riskScore, 88);
    assert.equal(result.severity, 'High');
  });

  it('scores large verified breaches from the article', () => {
    const result = agent.assess(analysis({ records_affected: { value: 12_000_000, noun: 'customers', evidence: 'q' } }), []);
    assert.equal(result.severity, 'High');
    assert.match(result.factors[0].label, /12 million customers/);
  });

  it('treats hospital disruption as Critical', () => {
    const result = agent.assess(analysis({ service_disruption: { evidence: 'q', critical_sector: true } }), []);
    assert.equal(result.severity, 'Critical');
  });

  it('marks law-enforcement news as informational Low', () => {
    const result = agent.assess(analysis({ incident_type: 'law_enforcement' }), []);
    assert.equal(result.severity, 'Low');
  });
});

describe('vulnerability helpers', () => {
  it('extracts and de-duplicates CVE IDs', () => {
    assert.deepEqual(extractCveIds('Fixes cve-2024-3400 and CVE-2024-3400, plus CVE-2023-12345.'), ['CVE-2024-3400', 'CVE-2023-12345']);
    assert.deepEqual(extractCveIds('CVE-1888-1234 is not real'), []);
  });

  it('prefers NVD primary CVSS v3.1 scores', () => {
    const picked = pickCvss({
      cvssMetricV31: [
        { type: 'Secondary', source: 'vendor@example.com', cvssData: { baseScore: 9.1, baseSeverity: 'CRITICAL' } },
        { type: 'Primary', source: 'nvd@nist.gov', cvssData: { baseScore: 8.1, baseSeverity: 'HIGH' } },
      ],
      cvssMetricV40: [{ type: 'Secondary', cvssData: { baseScore: 9.3 } }],
    });
    assert.equal(picked?.score, 8.1);
    assert.equal(picked?.source, 'NVD');
  });
});

describe('feed cleanup', () => {
  it('strips WordPress "appeared first on" boilerplate', async () => {
    const { stripFeedBoilerplate } = await import('../src/agents/news-ingestion-agent');
    assert.equal(
      stripFeedBoilerplate('A flaw lets attackers bypass MFA. The post SonicWall Patches Exploited Flaw appeared first on SecurityWeek.'),
      'A flaw lets attackers bypass MFA.'
    );
    assert.equal(stripFeedBoilerplate('Nothing to strip here.'), 'Nothing to strip here.');
  });
});

describe('threat level copy', () => {
  it('pluralizes words ending in y correctly', async () => {
    const { threatReason } = await import('../src/lib/severity');
    assert.match(threatReason({ critical: 1, high: 1, exploitedCves: 6 }, 11), /6 vulnerabilities confirmed/);
    assert.match(threatReason({ critical: 0, high: 0, exploitedCves: 1 }, 1), /1 vulnerability confirmed/);
  });
});

describe('money signals', () => {
  it('caps fines well below stolen money', () => {
    const stolen = agent.assess(analysis({ financial_loss: { amount: 2e8, currency: 'USD', kind: 'stolen', evidence: 'q' } }), []);
    const fine = agent.assess(analysis({ financial_loss: { amount: 2e8, currency: 'USD', kind: 'fine', evidence: 'q' } }), []);
    assert.equal(stolen.severity, 'Critical');
    assert.equal(fine.riskScore, 50);
    assert.match(fine.factors[0].label, /fines or settlements/);
  });
});
