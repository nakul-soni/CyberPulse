import { ACTOR_MATCHERS } from '../knowledge/threat-actors';
import { contentWords, parseAmount, splitSentences, wordCount, type Sentence } from '../lib/text';
import type { Audience, DataType, IncidentType, LossKind, StoryAnalysis } from '../lib/types';
import { ANALYSIS_VERSION } from '../lib/types';

const SIGNAL_WORDS =
  /\b(exploit\w*|zero-day|ransomware|breach\w*|stole\w*|stolen|leak\w*|exposed|million|billion|patch\w*|update[sd]?|vulnerab\w+|flaw|attack\w*|compromis\w*|malware|phishing|CVE-\d{4}-\d+|hackers?|customers|users|records|data|arrest\w*|warn\w*)\b/gi;

const ADVICE = /^\s*["\u201c]?(?:install|apply|patch|update|upgrade|enable|disable|reset|change|rotate|review|monitor|block|restrict|remove|check|audit|limit|avoid|use|ensure|consider|make|keep|turn|implement|prioriti[sz]e|deploy)\b|\b(should|recommend\w*|advis\w+|urg(?:e|es|ed|ing))\b/i;
const LEGAL_CONTEXT = /\b(indict\w*|charged|charges|court|prosecutors?|sentenced|pleaded|undercover|extradit\w*|convicted|arrested|lawsuit|plaintiffs?)\b/i;
const VULN_CONTEXT = /\b(vulnerab\w*|flaws?|bugs?|CVE-\d{4}-\d+|zero-days?|0-days?|exploit (?:chain|code)|security (?:hole|issue)|in the wild)\b/i;
const HYPOTHETICAL = /\b(could|can|may|might|would|if|potentially|theoretically)\b[^.;]{0,40}\bexploit/i;
const EXPLOITED =
  /\b(actively exploited|exploited in the wild|under active exploitation|exploited in (?:real[- ]world |limited |targeted |ongoing )?attacks|(?:is|are|was|were|has been|have been|being) (?:actively )?exploited|exploitation (?:has been |was |is )?(?:observed|detected|confirmed|ongoing))\b/i;
const NOT_EXPLOITED =
  /\b(no evidence (?:of|that)|not (?:aware of|seen any|been exploited)|(?:isn't|is not|aren't|are not) aware|no (?:indication|signs?) (?:of|that)|there (?:is|are) no (?:reports|evidence)|before (?:it|they) could be exploited|not (?:yet )?(?:been )?exploited)\b/i;
const PROOF_OF_CONCEPT =
  /\b(proof[- ]of[- ]concept|PoC (?:exploit|code)|exploit code (?:is |has been |was )?(?:now )?(?:publicly )?(?:available|released|published))\b/i;

const RECORDS =
  /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(million|billion|thousand|mn|bn|m|k)?\+?\s+(?:[A-Za-z-]+\s+){0,3}?(people|individuals|persons|customers|users|patients|accounts|records|employees|members|students|subscribers|victims|consumers|citizens|clients|policyholders|donors|residents)\b/i;
const BREACH_CONTEXT = /\b(affected|impacted|exposed|stolen|stole|compromised|leaked|breach\w*|accessed|exfiltrated|notif\w+|scraped|dumped)\b/i;

const MONEY = /(US\$|\$|€|£|USD\s?|EUR\s?|GBP\s?)(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(million|billion|thousand|mn|bn|m|k)?\b/i;
const NOT_A_LOSS = /\b(raised|raises|funding|valuation|acquir\w+|acquisition|revenue|market (?:size|cap|worth)|investment|invest\w*|series [a-f]|bounty|bounties|reward|budget|spend\w*|grant|prize)\b/i;
const LOSS_KINDS: Array<[LossKind, RegExp]> = [
  ['stolen', /\b(stole|stolen|theft|heist|siphon\w*|drain\w*|looted|laundered|steal\w*|pilfer\w*)\b/i],
  ['ransom', /\b(ransom|extort\w*)\b/i],
  ['fine', /\b(fined|a fine of|penalt\w+|settle(?:d|ment)|ordered to pay)\b/i],
  ['fraud', /\b(fraud\w*|scam\w*|swindl\w*|bilked)\b/i],
  ['loss', /\b(losses|lost|cost (?:the company|it|them)|damages)\b/i],
];
const CURRENCIES: Record<string, string> = { '$': 'USD', 'US$': 'USD', USD: 'USD', '€': 'EUR', EUR: 'EUR', '£': 'GBP', GBP: 'GBP' };

const DATA_PATTERNS: Record<DataType, RegExp> = {
  credentials: /\b(passwords?(?!\s*manag)|credentials|login details|API keys?|access tokens?|session (?:cookies|tokens)|private keys?|secrets)\b/i,
  personal_info: /\b(customer (?:data|records|information)|full names?|names|email addresses|phone numbers|home addresses|physical addresses|dates? of birth|personal (?:data|information|details)|PII|contact (?:details|information))\b/i,
  financial: /\b(credit cards?|payment cards?|card numbers|bank account\w*|banking details|financial (?:data|information|details)|IBANs?)\b/i,
  health: /\b(medical (?:records|data|information|histor\w+)|health (?:data|information|records)|patient (?:data|records|information)|diagnos\w+|prescriptions?|treatment information)\b/i,
  government_id: /\b(Social Security numbers?|SSNs?|passport (?:numbers|details|scans)|passports|driver'?s licen[cs]es?|national (?:ID|identity) numbers?|tax (?:ID|identification) numbers?)\b/i,
  source_code: /\bsource code\b/i,
  internal_documents: /\b(internal documents|confidential documents|corporate documents)\b/i,
  other: /$^/,
};
const VICTIM_DATA = /\b(customers?|users?|patients?|employees?|staff|members?|clients?|students?|individuals|people|personal|subscribers?|account holders?|travell?ers|guests|citizens|donors)\b/i;
const DATA_VERBS = /\b(exposed|stolen|stole|leaked|accessed|compromised|exfiltrated|breach\w*|obtained|scraped|dumped|published|for sale|downloaded|copied)\b/i;

const SERVICES = '(?:services|operations|systems|IT systems|networks?|production|business|websites?|portals?|stores|plants?|factories|deliveries|flights|appointments|care|payments)';
const DISRUPTION = new RegExp(
  [
    'outages?',
    `disrupt(?:ed|ion|ions|ing)\\s+(?:to\\s+|of\\s+)?(?:its\\s+|their\\s+|the\\s+|some\\s+)?${SERVICES}`,
    `${SERVICES}\\s+(?:were|was|are|is|went|remained|have been|has been)\\s+(?:down|offline|disrupted|unavailable|halted|suspended)`,
    `(?:took|taken|take|taking|knocked|knocking)\\s+(?:its\\s+|their\\s+|some\\s+|the\\s+|several\\s+)?(?:\\w+\\s+)?${SERVICES}\\s+offline`,
    `shut(?:ting)?\\s+down\\s+(?:its\\s+|their\\s+|the\\s+|some\\s+)?(?:\\w+\\s+)?${SERVICES}`,
    `(?:halted|suspended|paused)\\s+(?:its\\s+|their\\s+|some\\s+)?${SERVICES}`,
    'diverted ambulances',
    'cancel(?:l)?ed\\s+(?:flights|appointments|surgeries|procedures|classes)',
    'downtime',
  ].map((p) => `(?:${p})`).join('|'),
  'i'
);
const NO_DISRUPTION = /\bno (?:major |significant |operational )?(?:disruptions?|impact|outages?)|without (?:any )?disruption|not (?:been )?(?:disrupted|affected)|remain(?:s|ed)? (?:fully )?operational\b/i;
const TAKEDOWN_CONTEXT = /\b(police|authorities|law enforcement|FBI|Europol|seized|takedown|dismantl\w+|sanction\w*)\b/i;
const CRITICAL_SECTOR = /\b(hospital\w*|health ?care|patients?|clinic\w*|pipelines?|power|electric\w*|grid|water|energy|utilit\w+|airports?|airlines?|rail\w*|911|emergency|ambulance\w*)\b/i;

const RANSOMWARE_ATTACK_GUARD = LEGAL_CONTEXT;
const RANSOMWARE_ATTACK =
  /\b(ransomware attack|hit by (?:a )?ransomware|ransomware (?:gang|group|operators?|actors?) (?:has |have )?(?:claimed|hit|breached|attacked|encrypted)|encrypted (?:its |their |the company's )?(?:systems|files|servers|data|network))\b/i;

const TRACKED_ACTOR = /\b(?:tracked as|dubbed|known as|attributed (?:it )?to|linked to)\s+(UNC\d{3,5}|Storm-\d{3,5}|TA\d{3,4}|DEV-\d{3,4}|CL-[A-Z]{2,4}-\d{2,4})\b/;

const ATTACK_VECTOR =
  /\b(gained (?:initial )?access (?:to|through|via|using|by)|initial access (?:was |is )?(?:gained |obtained |achieved )?(?:through|via|using)|by exploiting|exploited (?:a|an|the) (?:vulnerab\w+|flaw|zero-day|bug)|through (?:a |an )?(?:phishing|compromised|stolen|malicious|vulnerable|third-party)|using (?:stolen|compromised|leaked|valid) (?:credentials|passwords|accounts|tokens)|via (?:a |an )?(?:phishing|malicious|compromised|vulnerable|third-party|social engineering)|stemmed from|was (?:caused|traced) (?:by|to)|due to (?:a |an )?(?:misconfigur\w+|vulnerab\w+|flaw|compromised))\b/i;

const PATCH_AVAILABLE =
  /\b(released (?:security )?(?:updates?|patch(?:es)?|fixes|a fix)|(?:has|have) (?:been )?patched|patched (?:in|the|this|these|it)|fixed in (?:version|versions|release)|(?:addressed|fixed|resolved) (?:the|this|these|both|all|two|three) (?:flaws?|vulnerabilit\w+|issues?|bugs?)|security updates? (?:are|is) (?:now )?available|update to (?:version|the latest)|upgrade to (?:version|the latest)|patches are (?:now )?available)\b/i;
const PATCH_MISSING =
  /\b(no (?:patch|fix) (?:is )?(?:available|yet)|(?:remains|remain|is|are) unpatched|(?:has|have) (?:not|yet to) (?:released|issued|shipped) (?:a )?(?:patch|fix)|no fix (?:exists|has been released)|without a (?:patch|fix))\b/i;

const ACTION =
  /\b(should (?:immediately |promptly |urgently )?(?:update|upgrade|apply|install|patch|enable|disable|reset|change|rotate|review|monitor|block|restrict|remove|uninstall|check|audit|limit|avoid)|(?:are|is) (?:strongly )?(?:advised|urged|recommended|encouraged) to|recommends? (?:that )?(?:users|customers|organi[sz]ations|admins|administrators|you)|it is recommended|users can protect|to mitigate|as a (?:precaution|mitigation)|workarounds?)\b/i;

const TYPE_KEYWORDS: Array<[IncidentType, RegExp, number]> = [
  ['ransomware', /\bransomware\b/gi, 1.5],
  ['law_enforcement', /\b(arrest\w*|sentenced|extradit\w*|charged|charges|accused|indict\w*|takedown|seized|dismantl\w+|Europol|Interpol|Department of Justice|police|pleaded guilty|prison|convicted|prosecutors?|plead\w* guilty|guilty plea)\b/gi, 1.4],
  ['data_breach', /\b(data breach\w*|data leaks?|leaked (?:data|records|databases?|information)|exposed (?:data|records|databases?|customer|personal)|stolen data|customer data|personal (?:data|information)|exfiltrat\w+)\b/gi, 1.3],
  ['data_breach', /\b(breach(?:ed|es)?|stolen|stole|pilfer\w*|hacked)\b/gi, 0.5],
  ['data_breach', /\bexpos(?:es|ed|ing)\s+(?:\w+\s+){0,3}(?:data|credentials|records|information|details|passwords|emails)\b|\bcyber-?attack\w*\s+(?:\w+\s+){0,2}(?:accessing|exposing|stealing|compromising)\b|\b(?:personal|customer|patient|user|business) (?:and \w+ )?(?:information|data|records)\b/gi, 1.2],
  ['vulnerability', /\b(CVE-\d{4}-\d+|vulnerabilit\w+|flaws?|zero-day|0-day|patch(?:es|ed)?|security updates?)\b/gi, 1],
  ['phishing', /\b(phishing|smishing|vishing|spear-phishing|lures?|fake login|credential harvesting)\b/gi, 1.2],
  ['supply_chain', /\b(supply[- ]chain|npm|PyPI|malicious packages?|dependenc\w+|open[- ]source librar\w+|GitHub Actions|browser extensions?)\b/gi, 1.2],
  ['malware_campaign', /\b(malware|trojan|infostealers?|stealers?|botnets?|backdoors?|loaders?|spyware|wipers?|rootkits?|worms?)\b/gi, 1],
  ['ddos', /\b(DDoS|denial[- ]of[- ]service|Tbps)\b/gi, 1.5],
  ['espionage', /\b(espionage|cyberespionage|state-sponsored|state-backed|nation-state|spying|spies|spy campaign|snoop\w*|lurk\w*)\b/gi, 1.3],
  ['fraud_scam', /\b(scams?|scammers|fraud\w*|business email compromise|heist|crypto (?:theft|drainers?)|investment scams?)\b/gi, 1],
  ['policy_regulation', /\b(legislation|regulat\w+|directive|compliance|GDPR|NIS2|executive order|lawsuit|class action|lawmakers|policy)\b/gi, 1],
  ['research', /\b(researchers? (?:found|discovered|demonstrated|showed)|new technique|proof[- ]of[- ]concept|study|survey)\b/gi, 0.8],
];

const AUDIENCE_KEYWORDS: Array<[Audience, RegExp]> = [
  ['individuals', /\b(consumers?|smartphones?|Android|iPhone|iOS|Chrome users|WhatsApp|Telegram|gamers|personal (?:devices|accounts)|home users|shoppers)\b/gi],
  ['developers', /\b(developers?|npm|PyPI|GitHub|GitLab|repositor\w+|open[- ]source|librar(?:y|ies)|packages?|CI\/CD|VS Code|IDE)\b/gi],
  ['enterprises', /\b(enterprises?|organi[sz]ations|businesses|corporate|firewalls?|VPNs?|Active Directory|Exchange|SharePoint|Fortinet|FortiGate|Cisco|Palo Alto|Ivanti|Citrix|VMware|SAP|Oracle|SonicWall|Microsoft 365)\b/gi],
  ['healthcare', /\b(hospitals?|health ?care|patients?|medical|clinics?|pharmac\w+)\b/gi],
  ['finance', /\b(banks?|banking|financial (?:institutions|services|sector)|fintech|cryptocurrency|crypto exchanges?|payments?|insurers?)\b/gi],
  ['government', /\b(governments?|federal|agenc(?:y|ies)|ministr(?:y|ies)|military|defen[cs]e (?:contractors?|sector)|municipal\w*|public sector)\b/gi],
  ['critical_infrastructure', /\b(critical infrastructure|utilit(?:y|ies)|power grids?|energy (?:sector|companies)|water (?:utilities|systems|treatment)|telecom\w*|ICS|SCADA|operational technology)\b/gi],
];

function count(pattern: RegExp, text: string): number {
  return (text.match(pattern) ?? []).length;
}

export function summarize(title: string, sentences: Sentence[], limit = 3): string[] {
  if (sentences.length === 0) return [];
  const titleWords = new Set(contentWords(title));
  const scored = sentences.map((s) => {
    const words = contentWords(s.text);
    const overlap = titleWords.size ? words.filter((w) => titleWords.has(w)).length / Math.max(4, titleWords.size) : 0;
    const signals = Math.min(3, count(SIGNAL_WORDS, s.text)) / 3;
    const position = 1 / (1 + s.index * 0.35);
    const numbers = /\d/.test(s.text) ? 0.08 : 0;
    const quote = /^["“]/.test(s.text) ? -0.1 : 0;
    return { ...s, words, score: position * 0.45 + Math.min(1, overlap) * 0.35 + signals * 0.2 + numbers + quote };
  });
  const picked: typeof scored = [];
  for (const candidate of [...scored].sort((a, b) => b.score - a.score)) {
    const seen = new Set(candidate.words);
    const duplicate = picked.some((p) => p.words.filter((w) => seen.has(w)).length / Math.max(1, Math.min(p.words.length, seen.size)) > 0.6);
    if (duplicate) continue;
    picked.push(candidate);
    if (picked.length === limit) break;
  }
  return picked.sort((a, b) => a.index - b.index).map((p) => p.text);
}

function firstMatch(sentences: Sentence[], test: (text: string) => boolean): string | null {
  return sentences.find((s) => test(s.text))?.text ?? null;
}

const isFact = (text: string): boolean => !ADVICE.test(text);

function exploitation(sentences: Sentence[]): StoryAnalysis['exploitation'] {
  let negative: string | null = null;
  let poc: string | null = null;
  for (const { text } of sentences) {
    if (!isFact(text)) continue;
    const mentionsExploit = /exploit/i.test(text);
    if (mentionsExploit && NOT_EXPLOITED.test(text)) {
      negative ??= text;
      continue;
    }
    if (EXPLOITED.test(text) && VULN_CONTEXT.test(text) && !HYPOTHETICAL.test(text)) return { status: 'actively_exploited', evidence: text };
    if (PROOF_OF_CONCEPT.test(text)) poc ??= text;
  }
  if (negative) return { status: 'not_exploited', evidence: negative };
  if (poc) return { status: 'proof_of_concept', evidence: poc };
  return { status: 'not_disclosed', evidence: null };
}

function recordsAffected(sentences: Sentence[]): StoryAnalysis['records_affected'] {
  for (const { text } of sentences) {
    if (!isFact(text) || !BREACH_CONTEXT.test(text)) continue;
    const match = text.match(RECORDS);
    if (!match || match.index === undefined) continue;
    if (text[match.index - 1] === '$') continue;
    const value = parseAmount(match[1], match[2]);
    if (!Number.isFinite(value) || value < 2) continue;
    if (!match[2] && !match[1].includes(',') && value >= 1990 && value <= 2035) continue;
    return { value: Math.round(value), noun: match[3].toLowerCase(), evidence: text };
  }
  return null;
}

function financialLoss(sentences: Sentence[]): StoryAnalysis['financial_loss'] {
  for (const { text } of sentences) {
    const match = text.match(MONEY);
    if (!match || !isFact(text)) continue;
    if (NOT_A_LOSS.test(text)) continue;
    const kind = LOSS_KINDS.find(([, pattern]) => pattern.test(text))?.[0];
    if (!kind) continue;
    const amount = parseAmount(match[2], match[3]);
    if (!Number.isFinite(amount) || amount < 1000) continue;
    const currency = CURRENCIES[match[1].trim()] ?? 'USD';
    return { amount: Math.round(amount), currency, kind, evidence: text };
  }
  return null;
}

const NEGATION_BEFORE = /\b(no|not|never|without|nor|neither|n't|excluding|except)\b[^.;]{0,30}$/i;

export function mentionsUnnegated(text: string, pattern: RegExp): boolean {
  const global = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  for (const match of text.matchAll(global)) {
    const start = match.index ?? 0;
    const before = text.slice(Math.max(0, start - 40), start);
    if (NEGATION_BEFORE.test(before)) continue;
    if (/^Password/.test(match[0]) && /[A-Z][a-z]+\s+$/.test(before)) continue;
    return true;
  }
  return false;
}

function dataExposed(sentences: Sentence[]): StoryAnalysis['data_exposed'] {
  for (const { text } of sentences) {
    if (!isFact(text) || !DATA_VERBS.test(text) || !VICTIM_DATA.test(text)) continue;
    const types = (Object.keys(DATA_PATTERNS) as DataType[]).filter((t) => mentionsUnnegated(text, DATA_PATTERNS[t]));
    if (types.length > 0) return { types, evidence: text };
  }
  return null;
}

function serviceDisruption(sentences: Sentence[]): StoryAnalysis['service_disruption'] {
  const text = firstMatch(
    sentences,
    (t) => isFact(t) && DISRUPTION.test(t) && !NO_DISRUPTION.test(t) && !TAKEDOWN_CONTEXT.test(t) && !/\b(could|may|might|would)\b/i.test(t)
  );
  return text ? { evidence: text, critical_sector: CRITICAL_SECTOR.test(text) } : null;
}

function threatActor(sentences: Sentence[]): StoryAnalysis['threat_actor'] {
  for (const { text } of sentences) {
    for (const { actor, pattern } of ACTOR_MATCHERS) {
      if (pattern.test(text)) return { name: actor.name, slug: actor.slug, evidence: text };
    }
  }
  for (const { text } of sentences) {
    const tracked = text.match(TRACKED_ACTOR);
    if (tracked) return { name: tracked[1], slug: null, evidence: text };
  }
  return null;
}

function patchStatus(sentences: Sentence[]): StoryAnalysis['patch'] {
  const available = firstMatch(sentences, (t) => isFact(t) && PATCH_AVAILABLE.test(t));
  if (available) return { available: true, evidence: available };
  const missing = firstMatch(sentences, (t) => PATCH_MISSING.test(t));
  return missing ? { available: false, evidence: missing } : null;
}

function classify(title: string, sentences: Sentence[], facts: { ransomware: boolean; nationState: boolean }): IncidentType {
  const lead = sentences.slice(0, 8).map((s) => s.text).join(' ');
  const scores = new Map<IncidentType, number>();
  for (const [type, pattern, weight] of TYPE_KEYWORDS) {
    scores.set(type, (scores.get(type) ?? 0) + (count(pattern, title) * 3 + count(pattern, lead)) * weight);
  }
  if (facts.ransomware) scores.set('ransomware', (scores.get('ransomware') ?? 0) + 4);
  if (facts.nationState) scores.set('espionage', (scores.get('espionage') ?? 0) + 3);
  if ((scores.get('law_enforcement') ?? 0) >= 5) return 'law_enforcement';
  let best: IncidentType = 'other';
  let bestScore = 0;
  for (const [type, score] of scores) {
    if (score > bestScore) {
      best = type;
      bestScore = score;
    }
  }
  return bestScore >= 1.5 ? best : 'other';
}

function audience(title: string, text: string): Audience[] {
  return AUDIENCE_KEYWORDS.filter(([, pattern]) => count(pattern, title) * 2 + count(pattern, text) >= 2).map(([a]) => a);
}

export interface StoryInput {
  title: string;
  text: string;
  sourceText: StoryAnalysis['source_text'];
}

export class StoryAnalysisAgent {
  analyze(input: StoryInput): StoryAnalysis {
    const sentences = splitSentences(input.text);
    const titleSentence: Sentence = { text: input.title, index: -1, paragraph: -1 };
    const factSentences = [titleSentence, ...sentences];
    const summarized = summarize(input.title, sentences);
    const fallback = input.text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/)[0]?.slice(0, 400) ?? '';
    const summarySentences = summarized.length > 0 ? summarized : fallback.length >= 20 ? [fallback] : [];

    const ransomware = firstMatch(factSentences, (t) => isFact(t) && RANSOMWARE_ATTACK.test(t) && !RANSOMWARE_ATTACK_GUARD.test(t));
    const actor = threatActor(factSentences);
    const nationState = Boolean(actor?.slug && ACTOR_MATCHERS.find((m) => m.actor.slug === actor.slug)?.actor.kind === 'nation-state');
    const vector = firstMatch(sentences, (t) => isFact(t) && ATTACK_VECTOR.test(t) && !/\b(could|may|might|would|if)\b/i.test(t));
    const actions = sentences.filter((s) => ACTION.test(s.text)).slice(0, 3).map((s) => s.text);
    const lead = sentences.slice(0, 12).map((s) => s.text).join(' ');

    return {
      version: ANALYSIS_VERSION,
      method: 'extractive',
      summary: summarySentences.join(' '),
      summary_sentences: summarySentences,
      incident_type: classify(input.title, sentences, { ransomware: Boolean(ransomware), nationState }),
      audience: audience(input.title, lead),
      exploitation: exploitation(factSentences),
      records_affected: recordsAffected(factSentences),
      financial_loss: financialLoss(factSentences),
      data_exposed: dataExposed(factSentences),
      service_disruption: serviceDisruption(factSentences),
      ransomware_attack: ransomware ? { evidence: ransomware } : null,
      threat_actor: actor,
      attack_vector: vector ? { evidence: vector } : null,
      patch: patchStatus(factSentences),
      recommended_actions: actions,
      reading_minutes: Math.max(1, Math.round(wordCount(input.text) / 220)),
      source_text: input.sourceText,
      analyzed_at: new Date().toISOString(),
    };
  }
}

