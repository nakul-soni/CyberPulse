import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConceptTaggerAgent } from '../src/agents/concept-tagger-agent';
import { ATTACK_EXPLAINERS } from '../src/knowledge/attack-types';
import { cvssHeadline, decodeCvssVector } from '../src/knowledge/cvss';
import { CWE } from '../src/knowledge/cwe';
import { findTerm, GLOSSARY } from '../src/knowledge/glossary';
import { THREAT_ACTORS } from '../src/knowledge/threat-actors';
import { INCIDENT_TYPE_LABELS, type IncidentType } from '../src/lib/types';

describe('knowledge base consistency', () => {
  it('has unique glossary slugs and valid related links', () => {
    const slugs = GLOSSARY.map((t) => t.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const term of GLOSSARY) {
      for (const related of term.related) assert.ok(findTerm(related), `${term.slug} → missing related term ${related}`);
      assert.ok(term.short.length > 20 && term.detail.length > 40, `${term.slug} needs real content`);
    }
  });

  it('has an explainer for every incident type, linked to existing concepts', () => {
    for (const type of Object.keys(INCIDENT_TYPE_LABELS) as IncidentType[]) {
      const explainer = ATTACK_EXPLAINERS[type];
      assert.ok(explainer, `missing explainer for ${type}`);
      assert.ok(explainer.steps.length >= 3);
      for (const slug of explainer.concepts) assert.ok(findTerm(slug), `${type} → missing concept ${slug}`);
    }
  });

  it('has unique threat-actor slugs and CWE entries pointing to real glossary terms', () => {
    const slugs = THREAT_ACTORS.map((a) => a.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const entry of Object.values(CWE)) if (entry.glossary) assert.ok(findTerm(entry.glossary), `${entry.id} → ${entry.glossary}`);
  });
});

describe('CVSS decoder', () => {
  it('decodes v3.1 vectors into plain language', () => {
    const vector = 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H';
    const metrics = decodeCvssVector(vector);
    assert.equal(metrics.length, 8);
    assert.equal(metrics[0].value, 'Network');
    assert.equal(cvssHeadline(vector), 'attackable over the network, no login needed, no victim action needed, easy to exploit');
  });

  it('decodes v4.0 vectors and ignores unknown input', () => {
    assert.ok(decodeCvssVector('CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N').some((m) => m.metric === 'Attack requirements'));
    assert.deepEqual(decodeCvssVector('not-a-vector'), []);
    assert.deepEqual(decodeCvssVector(null), []);
  });
});

describe('ConceptTaggerAgent', () => {
  const tagger = new ConceptTaggerAgent();

  it('links concepts mentioned in the story with the sentence that mentions them', () => {
    const concepts = tagger.tag({
      title: 'Phishing kit steals MFA codes',
      text: 'A new phishing kit uses an adversary-in-the-middle proxy to steal MFA codes and session cookies from victims who log in.',
      incidentType: 'phishing',
      actorSlug: null,
      hasCves: false,
      hasKev: false,
      hasEpssSignal: false,
    });
    const slugs = concepts.map((c) => c.slug);
    assert.equal(slugs[0], 'phishing');
    assert.ok(slugs.includes('aitm'));
    assert.ok(slugs.includes('mfa'));
    assert.ok(concepts.find((c) => c.slug === 'aitm')?.evidence?.includes('adversary-in-the-middle'));
  });

  it('adds official-data concepts and requires two mentions for broad terms', () => {
    const concepts = tagger.tag({
      title: 'Exploited Ivanti flaw',
      text: 'Ivanti fixed a flaw in its VPN appliance. Check the logs.',
      incidentType: 'vulnerability',
      actorSlug: null,
      hasCves: true,
      hasKev: true,
      hasEpssSignal: false,
    });
    const slugs = concepts.map((c) => c.slug);
    assert.ok(slugs.includes('kev'));
    assert.ok(slugs.includes('cve'));
    assert.ok(!slugs.includes('siem'));
    assert.ok(concepts.length <= 8);
  });
});
