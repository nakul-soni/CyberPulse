import { THREAT_ACTORS, type ThreatActor } from '../knowledge/threat-actors';

const normalizeKey = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]/g, '');

const GROUP_INDEX: Map<string, ThreatActor> = (() => {
  const index = new Map<string, ThreatActor>();
  for (const actor of THREAT_ACTORS.filter((a) => a.kind === 'ransomware' || a.kind === 'cybercrime')) {
    for (const name of [actor.slug, actor.name, ...actor.aliases, ...(actor.ambiguous ?? [])]) {
      const key = normalizeKey(name);
      if (key.length >= 3 && !index.has(key)) index.set(key, actor);
    }
  }
  return index;
})();

export function actorForGroup(groupName: string): ThreatActor | null {
  const key = normalizeKey(groupName);
  return GROUP_INDEX.get(key) ?? GROUP_INDEX.get(key.replace(/\d+$/, '')) ?? null;
}

export function groupLabel(groupName: string): string {
  return actorForGroup(groupName)?.name ?? groupName;
}

const ORG_SUFFIX = /[,\s]+(?:inc|incorporated|corp|corporation|co|company|llc|l\.l\.c|ltd|limited|plc|gmbh|ag|sa|s\.a|srl|s\.r\.l|spa|s\.p\.a|bv|b\.v|nv|pty|pte|oy|ab|as|kg|sas|sarl)\.?$/i;

export function victimKeyName(victim: string): string {
  let name = victim.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/^https?:\/\//i, '').replace(/^www\./i, '').trim();
  for (let i = 0; i < 3; i++) name = name.replace(ORG_SUFFIX, '').trim();
  return name.replace(/[.,;:]+$/, '').trim();
}

const GENERIC_WORDS = new Set(
  `victim victims warning verification update updates unknown test testing data database breach leak leaks leaked hacked hack
  company companies group hospital clinic school college university bank government city county state ministry police office
  security cyber attack ransomware customers customer users user files documents internal private confidential sample proof
  announcement notice news info information contact support service services system systems network archive backup backups
  new part full free sale sold auction price payment paid unpaid deadline timer published publish removed delete deleted`.split(/\s+/)
);

export function victimMentionedIn(victim: string, title: string): boolean {
  const name = victimKeyName(victim);
  const words = name.split(/\s+/).filter(Boolean);
  if (name.length < 5 || (words.length === 1 && name.length < 6)) return false;
  if (words.length === 1 && GENERIC_WORDS.has(name.toLowerCase())) return false;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const match = new RegExp(`(?<![\\p{L}\\p{N}.])${escaped}(?![\\p{L}\\p{N}]|\\.\\p{L})`, 'iu').exec(title);
  if (!match) return false;
  return words.length > 1 || /^\p{Lu}/u.test(match[0]);
}
