import type { Severity } from './types';

export type SeverityKey = Severity | 'Unrated';

export const SEVERITY_STYLE: Record<SeverityKey, { dot: string; bar: string; soft: string; text: string }> = {
  Critical: { dot: 'bg-sev-critical', bar: 'bg-sev-critical', soft: 'bg-sev-critical/10 border-sev-critical/35', text: 'text-sev-critical' },
  High: { dot: 'bg-sev-high', bar: 'bg-sev-high', soft: 'bg-sev-high/10 border-sev-high/35', text: 'text-sev-high' },
  Medium: { dot: 'bg-sev-medium', bar: 'bg-sev-medium', soft: 'bg-sev-medium/12 border-sev-medium/40', text: 'text-sev-medium' },
  Low: { dot: 'bg-sev-low', bar: 'bg-sev-low', soft: 'bg-sev-low/10 border-sev-low/35', text: 'text-sev-low' },
  Unrated: { dot: 'bg-sev-unrated', bar: 'bg-sev-unrated/50', soft: 'bg-surface-2 border-line', text: 'text-subtle' },
};

export type ThreatLevel = 'Critical' | 'High' | 'Elevated' | 'Guarded';

export const THREAT_LEVEL_SEVERITY: Record<ThreatLevel, SeverityKey> = {
  Critical: 'Critical',
  High: 'High',
  Elevated: 'Medium',
  Guarded: 'Low',
};

export interface ThreatInputs {
  critical: number;
  high: number;
  exploitedCves: number;
}

export function threatLevel({ critical, high, exploitedCves }: ThreatInputs): ThreatLevel {
  if (critical >= 2) return 'Critical';
  if (critical >= 1 || high >= 3) return 'High';
  if (high >= 1 || exploitedCves >= 1) return 'Elevated';
  return 'Guarded';
}

const plural = (n: number, word: string): string =>
  `${n} ${n === 1 ? word : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`}`;

export function threatReason({ critical, high, exploitedCves }: ThreatInputs, total: number): string {
  if (total === 0) return 'No new stories in the last 24 hours.';
  const parts: string[] = [];
  if (critical) parts.push(`${critical} critical`);
  if (high) parts.push(`${high} high-severity`);
  const lead = parts.length
    ? `${parts.join(' and ')} ${critical + high === 1 ? 'story' : 'stories'} out of ${total} in the last 24 hours`
    : `${plural(total, 'story')} in the last 24 hours, none rated high or critical`;
  const kev = exploitedCves
    ? `, with ${plural(exploitedCves, 'vulnerability')} confirmed exploited in the wild by CISA.`
    : '.';
  return lead + kev;
}
