import type { LossKind, Severity, SeverityAssessment, SeverityFactor, StoryAnalysis, VulnerabilityDto } from '../lib/types';
import { SENSITIVE_DATA_TYPES } from '../lib/types';

const INFORMATIONAL_TYPES = new Set(['law_enforcement', 'policy_regulation', 'research']);

function formatCount(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1).replace(/\.0$/, '')} billion`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')} million`;
  if (n >= 1e3) return `${Math.round(n / 1e3).toLocaleString('en-US')} thousand`;
  return String(n);
}

export const LOSS_LABEL: Record<LossKind, string> = {
  stolen: 'stolen',
  ransom: 'in ransom demands or payments',
  fraud: 'in fraud',
  fine: 'in fines or settlements',
  loss: 'in losses',
};

const CURRENCY_SYMBOL: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', JPY: '¥' };

export function formatMoney(amount: number, currency: string): string {
  const symbol = CURRENCY_SYMBOL[currency];
  const value = formatCount(amount);
  return symbol ? `${symbol}${value}` : `${value} ${currency}`;
}

export function severityFromScore(score: number): Severity {
  if (score >= 90) return 'Critical';
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

export class RiskSeverityAgent {
  assess(analysis: StoryAnalysis | null, vulns: VulnerabilityDto[]): SeverityAssessment {
    const factors: SeverityFactor[] = [];
    const add = (label: string, source: SeverityFactor['source'], points: number) =>
      factors.push({ label, source, points });

    const scored = vulns.filter((v) => v.cvssScore !== null);
    const worst = scored.sort((a, b) => (b.cvssScore ?? 0) - (a.cvssScore ?? 0))[0];
    if (worst && worst.cvssScore !== null) {
      add(
        `${worst.cveId} has CVSS ${worst.cvssScore.toFixed(1)}${worst.cvssSeverity ? ` (${worst.cvssSeverity.toLowerCase()})` : ''}`,
        worst.cvssFrom === 'cve_record' ? 'CVE record' : 'NVD',
        Math.round(worst.cvssScore * 10)
      );
    }

    const kev = vulns.filter((v) => v.kev);
    if (kev.length > 0) {
      const ransomware = kev.find((v) => v.kevRansomwareUse?.toLowerCase() === 'known');
      const critical = kev.find((v) => (v.cvssScore ?? 0) >= 9);
      if (ransomware) {
        add(`${ransomware.cveId} is exploited in the wild and used by ransomware gangs`, 'CISA KEV', 99);
      } else if (critical) {
        add(`${critical.cveId} is critical (CVSS ${critical.cvssScore?.toFixed(1)}) and exploited in the wild`, 'CISA KEV', 99);
      } else {
        add(`${kev[0].cveId} is confirmed exploited in the wild`, 'CISA KEV', 85);
      }
    }

    if (kev.length === 0) {
      const active = vulns.filter((v) => v.ssvcExploitation === 'active');
      const poc = vulns.find((v) => v.ssvcExploitation === 'poc');
      if (active.length > 0) {
        const total = active.find((v) => v.ssvcTechnicalImpact === 'total');
        const pick = total ?? active[0];
        add(
          total
            ? `CISA assesses ${pick.cveId} as actively exploited, giving attackers full control`
            : `CISA assesses ${pick.cveId} as actively exploited`,
          'CISA SSVC',
          total ? 90 : 85
        );
      } else if (poc) {
        add(`CISA notes public proof-of-concept exploit code for ${poc.cveId}`, 'CISA SSVC', 55);
      }
    }

    const epssTop = vulns
      .filter((v) => v.epss !== null)
      .sort((a, b) => (b.epss ?? 0) - (a.epss ?? 0))[0];
    if (epssTop && epssTop.epss !== null && epssTop.epss >= 0.1) {
      const pct = Math.round(epssTop.epss * 100);
      add(`${epssTop.cveId} has a ${pct}% predicted chance of exploitation in the next 30 days`, 'FIRST EPSS', epssTop.epss >= 0.5 ? 75 : 55);
    }

    if (analysis) {
      if (analysis.exploitation.status === 'actively_exploited' && analysis.exploitation.evidence) {
        const severeCve = worst && (worst.cvssScore ?? 0) >= 9;
        add('Article reports active exploitation', 'Article', severeCve ? 92 : 80);
      }

      const records = analysis.records_affected?.value;
      if (records) {
        const points = records >= 1e8 ? 95 : records >= 1e7 ? 88 : records >= 1e6 ? 78 : records >= 1e5 ? 65 : records >= 1e3 ? 50 : 40;
        add(`Article reports ${formatCount(records)} ${analysis.records_affected?.noun ?? 'people or records'} affected`, 'Article', points);
      }

      const loss = analysis.financial_loss;
      if (loss && loss.amount > 0) {
        const raw = loss.amount >= 1e8 ? 90 : loss.amount >= 1e7 ? 80 : loss.amount >= 1e6 ? 70 : loss.amount >= 1e5 ? 55 : 45;
        const points = loss.kind === 'fine' ? Math.min(raw, 50) : raw;
        add(`Article mentions ${formatMoney(loss.amount, loss.currency)} ${LOSS_LABEL[loss.kind]}`, 'Article', points);
      }

      if (analysis.data_exposed && analysis.data_exposed.types.length > 0) {
        const sensitive = analysis.data_exposed.types.filter((t) => SENSITIVE_DATA_TYPES.includes(t));
        if (sensitive.length > 0) {
          add(`Sensitive data exposed: ${sensitive.map((t) => t.replace('_', ' ')).join(', ')}`, 'Article', 72);
        } else {
          add(`Data exposed: ${analysis.data_exposed.types.map((t) => t.replace('_', ' ')).join(', ')}`, 'Article', 50);
        }
      }

      if (analysis.service_disruption) {
        add(
          analysis.service_disruption.critical_sector
            ? 'Article reports disruption to hospitals or critical infrastructure'
            : 'Article reports a service outage or disruption',
          'Article',
          analysis.service_disruption.critical_sector ? 92 : 75
        );
      }

      if (analysis.ransomware_attack) add('Article reports a ransomware attack', 'Article', 70);

      if (factors.length === 0 && analysis.patch?.available && analysis.exploitation.status !== 'actively_exploited') {
        add('Patch released; no exploitation reported', 'Article', 30);
      }

      if (factors.length === 0 && INFORMATIONAL_TYPES.has(analysis.incident_type)) {
        add('Informational news (no direct threat reported)', 'Article', 15);
      }
    }

    if (factors.length === 0) return { severity: null, riskScore: null, factors: [] };

    factors.sort((a, b) => b.points - a.points);
    const score = Math.min(100, factors[0].points);
    return { severity: severityFromScore(score), riskScore: score, factors };
  }
}
