export type ActorKind = 'nation-state' | 'cybercrime' | 'ransomware' | 'hacktivist';

export interface ThreatActor {
  slug: string;
  name: string;
  kind: ActorKind;
  origin?: string;
  aliases: string[];
  ambiguous?: string[];
  summary: string;
  mitreId?: string;
}

export const THREAT_ACTORS: ThreatActor[] = [
  { slug: 'apt28', name: 'APT28', kind: 'nation-state', origin: 'Russia (GRU)', aliases: ['APT28', 'Fancy Bear', 'Sofacy', 'Forest Blizzard', 'Sednit', 'STRONTIUM', 'Pawn Storm'], summary: 'Russian military intelligence (GRU) group known for espionage against governments, militaries and elections, often via phishing and router exploitation.', mitreId: 'G0007' },
  { slug: 'apt29', name: 'APT29', kind: 'nation-state', origin: 'Russia (SVR)', aliases: ['APT29', 'Cozy Bear', 'Midnight Blizzard', 'NOBELIUM', 'The Dukes'], summary: 'Russian foreign intelligence (SVR) group behind the SolarWinds supply-chain attack; focuses on long-term, stealthy access to governments and tech companies.', mitreId: 'G0016' },
  { slug: 'sandworm', name: 'Sandworm', kind: 'nation-state', origin: 'Russia (GRU)', aliases: ['Sandworm', 'APT44', 'Seashell Blizzard', 'Voodoo Bear'], summary: 'Russian GRU unit known for destructive attacks, including power-grid outages in Ukraine and the NotPetya wiper.', mitreId: 'G0034' },
  { slug: 'turla', name: 'Turla', kind: 'nation-state', origin: 'Russia (FSB)', aliases: ['Turla', 'Venomous Bear', 'Secret Blizzard'], ambiguous: ['Snake'], summary: 'Long-running Russian FSB espionage group known for sophisticated custom malware and hijacking other groups’ infrastructure.', mitreId: 'G0010' },
  { slug: 'gamaredon', name: 'Gamaredon', kind: 'nation-state', origin: 'Russia (FSB)', aliases: ['Gamaredon', 'Primitive Bear', 'Aqua Blizzard'], summary: 'Russian FSB group that runs high-volume phishing campaigns mostly against Ukrainian targets.', mitreId: 'G0047' },
  { slug: 'star-blizzard', name: 'Star Blizzard', kind: 'nation-state', origin: 'Russia (FSB)', aliases: ['Star Blizzard', 'COLDRIVER', 'SEABORGIUM'], ambiguous: ['Callisto'], summary: 'Russian group focused on credential phishing against politicians, journalists, NGOs and researchers.' },
  { slug: 'lazarus', name: 'Lazarus Group', kind: 'nation-state', origin: 'North Korea', aliases: ['Lazarus Group', 'Lazarus', 'Hidden Cobra', 'Diamond Sleet'], summary: 'North Korean state group behind major cryptocurrency thefts, the Sony Pictures hack and WannaCry; raises money for the regime.', mitreId: 'G0032' },
  { slug: 'kimsuky', name: 'Kimsuky', kind: 'nation-state', origin: 'North Korea', aliases: ['Kimsuky', 'Velvet Chollima', 'Emerald Sleet', 'APT43'], summary: 'North Korean intelligence-gathering group that targets think tanks, academics and governments with tailored phishing.', mitreId: 'G0094' },
  { slug: 'andariel', name: 'Andariel', kind: 'nation-state', origin: 'North Korea', aliases: ['Andariel', 'Onyx Sleet'], summary: 'North Korean group targeting defense, aerospace and healthcare, sometimes deploying ransomware for funds.', mitreId: 'G0138' },
  { slug: 'bluenoroff', name: 'BlueNoroff', kind: 'nation-state', origin: 'North Korea', aliases: ['BlueNoroff', 'Sapphire Sleet', 'TraderTraitor'], summary: 'North Korean financially motivated unit focused on banks and crypto companies.' },
  { slug: 'apt37', name: 'APT37', kind: 'nation-state', origin: 'North Korea', aliases: ['APT37', 'ScarCruft', 'InkySquid'], ambiguous: ['Reaper'], summary: 'North Korean espionage group mainly targeting South Korea, defectors and journalists.', mitreId: 'G0067' },
  { slug: 'apt41', name: 'APT41', kind: 'nation-state', origin: 'China', aliases: ['APT41', 'Wicked Panda', 'Double Dragon', 'Brass Typhoon'], summary: 'Chinese group that mixes state espionage with financially motivated crime, including supply-chain attacks.', mitreId: 'G0096' },
  { slug: 'volt-typhoon', name: 'Volt Typhoon', kind: 'nation-state', origin: 'China', aliases: ['Volt Typhoon', 'Vanguard Panda', 'Bronze Silhouette'], summary: 'Chinese group pre-positioning inside US critical infrastructure using "living off the land" techniques that blend in with normal admin activity.', mitreId: 'G1017' },
  { slug: 'salt-typhoon', name: 'Salt Typhoon', kind: 'nation-state', origin: 'China', aliases: ['Salt Typhoon', 'Earth Estries', 'GhostEmperor', 'FamousSparrow'], summary: 'Chinese group known for breaching major telecom providers to spy on communications.' },
  { slug: 'flax-typhoon', name: 'Flax Typhoon', kind: 'nation-state', origin: 'China', aliases: ['Flax Typhoon', 'Ethereal Panda'], summary: 'Chinese group linked to large IoT botnets and espionage against Taiwan.' },
  { slug: 'silk-typhoon', name: 'Silk Typhoon', kind: 'nation-state', origin: 'China', aliases: ['Silk Typhoon', 'HAFNIUM'], summary: 'Chinese group known for mass exploitation of Microsoft Exchange servers in 2021 and later attacks on IT supply chains.', mitreId: 'G0125' },
  { slug: 'mustang-panda', name: 'Mustang Panda', kind: 'nation-state', origin: 'China', aliases: ['Mustang Panda', 'Earth Preta', 'RedDelta', 'TA416'], summary: 'Chinese espionage group that targets governments and NGOs, often spreading malware via USB drives and lures.', mitreId: 'G0129' },
  { slug: 'apt40', name: 'APT40', kind: 'nation-state', origin: 'China', aliases: ['APT40', 'Gingham Typhoon'], ambiguous: ['Leviathan'], summary: 'Chinese group focused on maritime, defense and research targets; quick to exploit newly disclosed vulnerabilities.', mitreId: 'G0065' },
  { slug: 'apt31', name: 'APT31', kind: 'nation-state', origin: 'China', aliases: ['APT31', 'Violet Typhoon', 'Judgment Panda'], summary: 'Chinese espionage group targeting politicians, governments and dissidents.', mitreId: 'G0128' },
  { slug: 'unc3886', name: 'UNC3886', kind: 'nation-state', origin: 'China', aliases: ['UNC3886'], summary: 'Chinese espionage group that targets network devices and virtualization platforms where security tools are scarce.' },
  { slug: 'apt33', name: 'APT33', kind: 'nation-state', origin: 'Iran', aliases: ['APT33', 'Peach Sandstorm', 'Refined Kitten'], ambiguous: ['Elfin'], summary: 'Iranian group targeting aviation, energy and defense, known for password spraying.', mitreId: 'G0064' },
  { slug: 'apt34', name: 'OilRig', kind: 'nation-state', origin: 'Iran', aliases: ['OilRig', 'APT34', 'Hazel Sandstorm', 'Helix Kitten'], summary: 'Iranian espionage group targeting Middle Eastern governments, energy and telecom.', mitreId: 'G0049' },
  { slug: 'apt35', name: 'Charming Kitten', kind: 'nation-state', origin: 'Iran', aliases: ['Charming Kitten', 'APT35', 'Mint Sandstorm', 'APT42'], ambiguous: ['Phosphorus'], summary: 'Iranian group known for elaborate social engineering against journalists, activists and researchers.', mitreId: 'G0059' },
  { slug: 'muddywater', name: 'MuddyWater', kind: 'nation-state', origin: 'Iran', aliases: ['MuddyWater', 'Mango Sandstorm', 'Seedworm', 'Static Kitten'], summary: 'Iranian intelligence-linked group that often abuses legitimate remote-management tools.', mitreId: 'G0069' },
  { slug: 'scattered-spider', name: 'Scattered Spider', kind: 'cybercrime', aliases: ['Scattered Spider', 'Octo Tempest', 'UNC3944', '0ktapus', 'Muddled Libra'], summary: 'English-speaking young cybercriminals who phone help desks to reset passwords and MFA, then steal data or deploy ransomware.', mitreId: 'G1015' },
  { slug: 'shinyhunters', name: 'ShinyHunters', kind: 'cybercrime', aliases: ['ShinyHunters'], summary: 'Data-theft extortion group that steals and sells large customer databases, often from cloud and SaaS platforms.' },
  { slug: 'lapsus', name: 'Lapsus$', kind: 'cybercrime', aliases: ['Lapsus$', 'LAPSUS$', 'Strawberry Tempest', 'DEV-0537'], summary: 'Teenage extortion group that breached big tech firms by bribing insiders and abusing MFA prompts.', mitreId: 'G1004' },
  { slug: 'fin7', name: 'FIN7', kind: 'cybercrime', aliases: ['FIN7', 'Sangria Tempest', 'Carbon Spider'], summary: 'Financially motivated group famous for payment-card theft that later moved into ransomware partnerships.', mitreId: 'G0046' },
  { slug: 'ta505', name: 'TA505', kind: 'cybercrime', aliases: ['TA505'], summary: 'Prolific cybercrime group behind large malware spam campaigns and the Cl0p ransomware ecosystem.', mitreId: 'G0092' },
  { slug: 'lockbit', name: 'LockBit', kind: 'ransomware', aliases: ['LockBit'], summary: 'Once the most active ransomware-as-a-service operation; heavily disrupted by law enforcement in 2024 (Operation Cronos).' },
  { slug: 'alphv', name: 'ALPHV / BlackCat', kind: 'ransomware', aliases: ['ALPHV', 'BlackCat'], summary: 'Ransomware-as-a-service group behind the Change Healthcare attack; vanished in an apparent exit scam in 2024.' },
  { slug: 'clop', name: 'Cl0p', kind: 'ransomware', aliases: ['Cl0p', 'Clop'], summary: 'Extortion group known for mass data theft through zero-days in file-transfer software like MOVEit.' },
  { slug: 'akira', name: 'Akira', kind: 'ransomware', aliases: [], ambiguous: ['Akira'], summary: 'Ransomware group that often gets in through VPNs without multi-factor authentication.' },
  { slug: 'black-basta', name: 'Black Basta', kind: 'ransomware', aliases: ['Black Basta', 'BlackBasta'], summary: 'Ransomware group linked to former Conti members; known for help-desk impersonation via Microsoft Teams.' },
  { slug: 'play', name: 'Play', kind: 'ransomware', aliases: ['PlayCrypt'], ambiguous: ['Play'], summary: 'Ransomware group that targets organizations worldwide and exploits public-facing appliances.' },
  { slug: 'qilin', name: 'Qilin', kind: 'ransomware', aliases: ['Qilin'], ambiguous: ['Agenda'], summary: 'Ransomware-as-a-service group behind attacks on healthcare, including NHS pathology services.' },
  { slug: 'ransomhub', name: 'RansomHub', kind: 'ransomware', aliases: ['RansomHub'], summary: 'Ransomware-as-a-service platform that recruited affiliates from disrupted groups.' },
  { slug: 'medusa', name: 'Medusa', kind: 'ransomware', aliases: [], ambiguous: ['Medusa'], summary: 'Ransomware-as-a-service group that publishes stolen data on a leak site with countdown timers.' },
  { slug: 'rhysida', name: 'Rhysida', kind: 'ransomware', aliases: ['Rhysida'], summary: 'Ransomware group that targets education, healthcare and government.' },
  { slug: 'bianlian', name: 'BianLian', kind: 'ransomware', aliases: ['BianLian'], summary: 'Extortion group that shifted from encrypting files to pure data-theft extortion.' },
  { slug: 'hunters-international', name: 'Hunters International', kind: 'ransomware', aliases: ['Hunters International'], summary: 'Ransomware group believed to have taken over Hive’s code.' },
  { slug: 'inc-ransom', name: 'INC Ransom', kind: 'ransomware', aliases: ['INC Ransom'], summary: 'Ransomware group targeting healthcare, education and government.' },
  { slug: 'conti', name: 'Conti', kind: 'ransomware', aliases: ['Conti'], summary: 'Major Russian-speaking ransomware group that shut down in 2022 after its internal chats leaked; members formed new groups.' },
  { slug: 'revil', name: 'REvil', kind: 'ransomware', aliases: ['REvil', 'Sodinokibi'], summary: 'Ransomware group behind the Kaseya supply-chain attack; members were arrested in 2022.' },
  { slug: 'dragonforce', name: 'DragonForce', kind: 'ransomware', aliases: ['DragonForce'], summary: 'Ransomware cartel linked to attacks on UK retailers in 2025.' },
  { slug: 'interlock', name: 'Interlock', kind: 'ransomware', aliases: [], ambiguous: ['Interlock'], summary: 'Ransomware group that uses fake browser updates and fake CAPTCHA pages for initial access.' },
  { slug: 'safepay', name: 'SafePay', kind: 'ransomware', aliases: ['SafePay'], summary: 'Ransomware group that operates without affiliates and moves fast from access to encryption.' },
];

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export interface ActorMatcher {
  actor: ThreatActor;
  pattern: RegExp;
}

export const ACTOR_MATCHERS: ActorMatcher[] = THREAT_ACTORS.map((actor) => {
  const plain = actor.aliases.map((a) => `${escape(a)}`);
  const contextual = (actor.ambiguous ?? []).map(
    (a) => `${escape(a)}(?=\\s+(?:ransomware|gang|group|hackers|operation|operators|threat (?:actor|group)|APT|affiliates?|cybercrime))`
  );
  const alternatives = [...plain, ...contextual];
  return { actor, pattern: new RegExp(`(?<![\\w$])(?:${alternatives.join('|')})(?![\\w])`) };
});

export function findActorBySlug(slug: string): ThreatActor | undefined {
  return THREAT_ACTORS.find((a) => a.slug === slug);
}
