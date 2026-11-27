import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mentionsUnnegated, StoryAnalysisAgent, summarize } from '../src/agents/story-analysis-agent';
import { splitSentences } from '../src/lib/text';

const agent = new StoryAnalysisAgent();
const analyze = (title: string, text: string) => agent.analyze({ title, text, sourceText: 'full_article' });

describe('splitSentences', () => {
  it('drops headings, short lines and boilerplate, and keeps paragraphs apart', () => {
    const text = [
      'SonicWall has released security updates to fix seven vulnerabilities in SonicOS firewalls, including an exploited flaw.',
      'Large-scale attacks in Italy',
      'CSIRT Italia says it detected large-scale malicious campaigns that used autonomous AI agents against exposed endpoints.',
      'Subscribe to our newsletter to get the latest security news every morning in your inbox.',
    ].join('\n\n');
    const sentences = splitSentences(text).map((s) => s.text);
    assert.equal(sentences.length, 2);
    assert.ok(sentences[1].startsWith('CSIRT Italia'));
  });

  it('does not split on common abbreviations', () => {
    const sentences = splitSentences('The flaw affects U.S. agencies and many private companies around the world, the report says. A fix is available now for all users of the product.');
    assert.equal(sentences.length, 2);
  });
});

describe('summarize', () => {
  it('picks the most important sentences in article order and skips near-duplicates', () => {
    const title = 'SonicWall warns of new SSL-VPN MFA bypass flaw exploited in attacks';
    const text = [
      'SonicWall has released security updates to fix seven vulnerabilities in SonicOS firewalls, including an SSL-VPN authentication bypass flaw exploited in attacks.',
      'SonicWall released security updates to fix seven vulnerabilities in SonicOS firewalls including an SSL-VPN bypass flaw exploited in attacks.',
      'The company was founded in 1991 and is headquartered in California, where it employs many people.',
      'CISA has added CVE-2026-19868 to its Known Exploited Vulnerabilities catalog, confirming that the flaw has been exploited in the wild.',
    ].join('\n\n');
    const summary = summarize(title, splitSentences(text));
    assert.equal(summary.length, 3);
    assert.ok(summary[0].startsWith('SonicWall has released'));
    assert.ok(summary.some((s) => s.startsWith('CISA has added')));
    assert.ok(!summary.some((s) => s.startsWith('SonicWall released security updates')));
  });
});

describe('fact rules: exploitation', () => {
  it('detects confirmed exploitation of a vulnerability', () => {
    const a = analyze('Patch now', 'Fortinet warned that the authentication bypass vulnerability is being actively exploited in the wild against FortiGate devices.');
    assert.equal(a.exploitation.status, 'actively_exploited');
  });

  it('ignores advice sentences (real case: Switzerland story)', () => {
    const a = analyze('Agencies warn', 'Install critical security updates on internet-facing systems within 24 hours of release, and patch flaws already being exploited first.');
    assert.equal(a.exploitation.status, 'not_disclosed');
  });

  it('requires a vulnerability, not just the word "weaponized" (real case: 1Password)', () => {
    const a = analyze('Breach', 'The attacker is said to have weaponized the account to access source code and push malicious code to its backend systems.');
    assert.equal(a.exploitation.status, 'not_disclosed');
  });

  it('treats hypotheticals as not confirmed', () => {
    const a = analyze('Flaw', 'Researchers said the flaw could be exploited in attacks to take over unpatched servers remotely.');
    assert.equal(a.exploitation.status, 'not_disclosed');
  });

  it('recognizes explicit statements of no exploitation', () => {
    const a = analyze('Update', 'The vendor said there is no evidence that the vulnerability has been exploited in the wild so far.');
    assert.equal(a.exploitation.status, 'not_exploited');
  });
});

describe('fact rules: impact', () => {
  it('extracts people affected with the right number', () => {
    const a = analyze('Breach', 'The company said the breach affected 4.2 million customers whose names and email addresses were exposed.');
    assert.equal(a.records_affected?.value, 4200000);
    assert.equal(a.records_affected?.noun, 'customers');
  });

  it('does not mistake money or years for people', () => {
    const a = analyze('Report', 'In 2025 users reported problems, and the firm raised $40 million from investors to grow its user base.');
    assert.equal(a.records_affected, null);
    assert.equal(a.financial_loss, null);
  });

  it('labels stolen money, and skips funding and bounties', () => {
    const stolen = analyze('Heist', 'Hackers stole $133 million from the exchange by abusing a compromised hot wallet.');
    assert.equal(stolen.financial_loss?.kind, 'stolen');
    assert.equal(stolen.financial_loss?.amount, 133000000);
    const reward = analyze('Reward', 'The State Department offered a $10 million reward for information on the ransomware group leaders.');
    assert.equal(reward.financial_loss, null);
  });

  it('finds exposed data types and ignores "Password manager" and "Secure Remote Password" (real cases)', () => {
    const a = analyze(
      'Breach',
      "Password manager 1Password has suffered a backend breach after an attacker took over a staff member's corporate account. Exposed records included customers' names, email addresses, account and user IDs, public keys and parameters used by the Secure Remote Password (SRP) protocol."
    );
    assert.deepEqual(a.data_exposed?.types, ['personal_info']);
  });

  it('respects negation in data types', () => {
    const a = analyze('Breach', 'Customer names and email addresses were exposed, but no passwords or payment cards were accessed by the attackers.');
    assert.deepEqual(a.data_exposed?.types, ['personal_info']);
  });

  it('detects real disruption but not "no major disruptions" or a shut-down account (real cases)', () => {
    assert.ok(analyze('Attack', 'The ransomware attack forced the hospital to take its systems offline and divert ambulances.').service_disruption?.critical_sector);
    assert.equal(analyze('Attack', 'Two of the attacks succeeded, with no major disruptions reported by the operators.').service_disruption, null);
    assert.equal(analyze('Breach', '1Password shut down the compromised GitHub account and revoked the token the attacker had stolen.').service_disruption, null);
  });
});

describe('fact rules: actors, patches and type', () => {
  it('maps aliases to one threat actor and requires context for ambiguous names', () => {
    assert.equal(analyze('Espionage', 'Microsoft attributed the campaign to Forest Blizzard, a Russian military intelligence unit.').threat_actor?.slug, 'apt28');
    assert.equal(analyze('Games', 'Players can play the new game on any console released this year by the studio.').threat_actor, null);
    assert.equal(analyze('Attack', 'The Play ransomware gang claimed responsibility for the attack on the city.').threat_actor?.slug, 'play');
  });

  it('detects patch availability', () => {
    const a = analyze('Patch', 'Microsoft has released security updates that address the flaw in all supported versions of Windows.');
    assert.equal(a.patch?.available, true);
  });

  it('classifies court cases as law enforcement, not ransomware (real case)', () => {
    const a = analyze(
      'Data recovery firm co-founder accused of cashing in on ransomware victims',
      'The co-founder of a Florida data recovery firm has been indicted on charges that he secretly paid ransomware gangs. Prosecutors said the case leaned on an undercover operation run by FBI agents.'
    );
    assert.equal(a.incident_type, 'law_enforcement');
    assert.equal(a.ransomware_attack, null);
  });

  it('falls back to the first sentence when an excerpt is too short to rank', () => {
    const a = analyze('Short', 'Attackers hit a regional bank.');
    assert.deepEqual(a.summary_sentences, ['Attackers hit a regional bank.']);
  });
});

describe('mentionsUnnegated', () => {
  it('skips negated mentions', () => {
    assert.equal(mentionsUnnegated('No passwords were stolen.', /passwords/i), false);
    assert.equal(mentionsUnnegated('Passwords were stolen.', /passwords/i), true);
  });
});
