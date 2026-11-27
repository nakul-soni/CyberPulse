export interface DecodedMetric {
  metric: string;
  value: string;
  plain: string;
  risky: boolean;
}

type MetricTable = Record<string, { name: string; values: Record<string, [string, string, boolean]> }>;

const V3: MetricTable = {
  AV: {
    name: 'Attack vector',
    values: {
      N: ['Network', 'Can be attacked remotely over the internet or a network', true],
      A: ['Adjacent', 'Attacker must be on the same local network (e.g. same Wi-Fi)', false],
      L: ['Local', 'Attacker needs local access to the device (e.g. a logged-in account)', false],
      P: ['Physical', 'Attacker needs to physically touch the device', false],
    },
  },
  AC: {
    name: 'Attack complexity',
    values: {
      L: ['Low', 'Easy to exploit reliably, no special conditions', true],
      H: ['High', 'Needs special conditions or luck to succeed', false],
    },
  },
  PR: {
    name: 'Privileges required',
    values: {
      N: ['None', 'No login needed', true],
      L: ['Low', 'Needs a basic user account', false],
      H: ['High', 'Needs an admin account', false],
    },
  },
  UI: {
    name: 'User interaction',
    values: {
      N: ['None', 'No victim needs to click or do anything', true],
      R: ['Required', 'A victim must do something, like open a file or click a link', false],
    },
  },
  S: {
    name: 'Scope',
    values: {
      U: ['Unchanged', 'Impact stays within the vulnerable component', false],
      C: ['Changed', 'Can affect other components beyond the vulnerable one (e.g. escape a sandbox)', true],
    },
  },
  C: { name: 'Confidentiality', values: { H: ['High', 'Attacker can read all/sensitive data', true], L: ['Low', 'Some data exposure', false], N: ['None', 'No data exposure', false] } },
  I: { name: 'Integrity', values: { H: ['High', 'Attacker can change anything', true], L: ['Low', 'Limited ability to change data', false], N: ['None', 'Cannot change data', false] } },
  A: { name: 'Availability', values: { H: ['High', 'Can fully crash or shut down the system', true], L: ['Low', 'Can degrade performance', false], N: ['None', 'No impact on availability', false] } },
};

const V4: MetricTable = {
  AV: V3.AV,
  AC: V3.AC,
  AT: {
    name: 'Attack requirements',
    values: {
      N: ['None', 'No special setup on the target is needed', true],
      P: ['Present', 'Only works when certain conditions exist on the target', false],
    },
  },
  PR: V3.PR,
  UI: {
    name: 'User interaction',
    values: {
      N: ['None', 'No victim action needed', true],
      P: ['Passive', 'Victim does something ordinary, like browsing', false],
      A: ['Active', 'Victim must take a deliberate action', false],
    },
  },
  VC: { name: 'Confidentiality (vulnerable system)', values: V3.C.values },
  VI: { name: 'Integrity (vulnerable system)', values: V3.I.values },
  VA: { name: 'Availability (vulnerable system)', values: V3.A.values },
  SC: { name: 'Confidentiality (other systems)', values: V3.C.values },
  SI: { name: 'Integrity (other systems)', values: V3.I.values },
  SA: { name: 'Availability (other systems)', values: V3.A.values },
};

export function decodeCvssVector(vector: string | null | undefined): DecodedMetric[] {
  if (!vector) return [];
  const table = vector.startsWith('CVSS:4') ? V4 : vector.startsWith('CVSS:3') ? V3 : null;
  if (!table) return [];
  const out: DecodedMetric[] = [];
  for (const part of vector.split('/')) {
    const [key, code] = part.split(':');
    const metric = table[key];
    const value = metric?.values[code];
    if (metric && value) out.push({ metric: metric.name, value: value[0], plain: value[1], risky: value[2] });
  }
  return out;
}

export function cvssHeadline(vector: string | null | undefined): string | null {
  const metrics = decodeCvssVector(vector);
  if (metrics.length === 0) return null;
  const get = (name: string) => metrics.find((m) => m.metric === name)?.value;
  const parts: string[] = [];
  if (get('Attack vector') === 'Network') parts.push('attackable over the network');
  if (get('Privileges required') === 'None') parts.push('no login needed');
  if (get('User interaction') === 'None') parts.push('no victim action needed');
  if (get('Attack complexity') === 'Low') parts.push('easy to exploit');
  return parts.length ? parts.join(', ') : null;
}

export function severityBand(score: number): string {
  if (score >= 9) return 'critical';
  if (score >= 7) return 'high';
  if (score >= 4) return 'medium';
  if (score > 0) return 'low';
  return 'none';
}
