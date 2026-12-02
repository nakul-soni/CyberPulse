export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';

export const SEVERITIES: Severity[] = ['Critical', 'High', 'Medium', 'Low'];

export type IncidentStatus = 'pending' | 'analyzing' | 'analyzed' | 'failed';

export type TextStatus = 'pending' | 'full' | 'excerpt';

export type IncidentType =
  | 'vulnerability'
  | 'data_breach'
  | 'ransomware'
  | 'malware_campaign'
  | 'phishing'
  | 'supply_chain'
  | 'ddos'
  | 'espionage'
  | 'fraud_scam'
  | 'law_enforcement'
  | 'policy_regulation'
  | 'research'
  | 'other';

export const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  vulnerability: 'Vulnerability',
  data_breach: 'Data Breach',
  ransomware: 'Ransomware',
  malware_campaign: 'Malware',
  phishing: 'Phishing',
  supply_chain: 'Supply Chain',
  ddos: 'DDoS',
  espionage: 'Espionage / APT',
  fraud_scam: 'Fraud / Scam',
  law_enforcement: 'Law Enforcement',
  policy_regulation: 'Policy / Regulation',
  research: 'Research',
  other: 'Other',
};

export type ExploitationStatus = 'actively_exploited' | 'proof_of_concept' | 'not_exploited' | 'not_disclosed';

export type DataType =
  | 'credentials'
  | 'personal_info'
  | 'financial'
  | 'health'
  | 'government_id'
  | 'source_code'
  | 'internal_documents'
  | 'other';

export const SENSITIVE_DATA_TYPES: DataType[] = ['credentials', 'financial', 'health', 'government_id'];

export type Audience =
  | 'individuals'
  | 'developers'
  | 'enterprises'
  | 'healthcare'
  | 'finance'
  | 'government'
  | 'critical_infrastructure';

export type LossKind = 'stolen' | 'ransom' | 'fraud' | 'fine' | 'loss';

export interface StoryAnalysis {
  version: 3;
  method: 'extractive';
  summary: string;
  summary_sentences: string[];
  incident_type: IncidentType;
  audience: Audience[];
  exploitation: { status: ExploitationStatus; evidence: string | null };
  records_affected: { value: number; noun: string; evidence: string } | null;
  financial_loss: { amount: number; currency: string; kind: LossKind; evidence: string } | null;
  data_exposed: { types: DataType[]; evidence: string } | null;
  service_disruption: { evidence: string; critical_sector: boolean } | null;
  ransomware_attack: { evidence: string } | null;
  threat_actor: { name: string; slug: string | null; evidence: string } | null;
  attack_vector: { evidence: string } | null;
  patch: { available: boolean; evidence: string } | null;
  recommended_actions: string[];
  reading_minutes: number;
  source_text: 'full_article' | 'rss_excerpt';
  analyzed_at: string;
}

export const ANALYSIS_VERSION = 3;

export interface ConceptLink {
  slug: string;
  evidence: string | null;
}

export type FactorSource = 'NVD' | 'CVE record' | 'CISA KEV' | 'CISA SSVC' | 'FIRST EPSS' | 'Article';

export interface SeverityFactor {
  label: string;
  source: FactorSource;
  points: number;
}

export interface SeverityAssessment {
  severity: Severity | null;
  riskScore: number | null;
  factors: SeverityFactor[];
}

export interface VulnerabilityDto {
  cveId: string;
  description: string | null;
  cvssScore: number | null;
  cvssSeverity: string | null;
  cvssVector: string | null;
  cvssVersion: string | null;
  cvssSource: string | null;
  cvssFrom: 'nvd' | 'cve_record' | null;
  cweIds: string[];
  nvdStatus: string | null;
  nvdPublishedAt: string | null;
  kev: boolean;
  kevDateAdded: string | null;
  kevDueDate: string | null;
  kevRansomwareUse: string | null;
  kevVendor: string | null;
  kevProduct: string | null;
  kevName: string | null;
  kevRequiredAction: string | null;
  epss: number | null;
  epssPercentile: number | null;
  recordState: string | null;
  ssvcExploitation: 'none' | 'poc' | 'active' | null;
  ssvcAutomatable: 'yes' | 'no' | null;
  ssvcTechnicalImpact: 'partial' | 'total' | null;
  ssvcAssessedAt: string | null;
}

export interface IncidentListItem {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  severity: Severity | null;
  attackType: string | null;
  riskScore: number | null;
  status: IncidentStatus;
  summary: string | null;
  cveCount: number;
  exploitedCves: string[];
  topFactor: string | null;
  excerpt: string | null;
  alsoReportedBy: string[];
}

export interface CoverageItem {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
}

export interface BreachDto {
  name: string;
  title: string;
  domain: string | null;
  breachDate: string | null;
  addedDate: string;
  pwnCount: number;
  description: string | null;
  dataClasses: string[];
  isVerified: boolean;
  isSensitive: boolean;
  matchedOn: string;
}

export interface LeakSiteClaim {
  victim: string;
  group: string;
  actorSlug: string | null;
  country: string | null;
  sector: string | null;
  discoveredAt: string;
}

export interface LeakSiteContext {
  claims: LeakSiteClaim[];
  actorActivity: { label: string; groups: string[]; last30d: number; last7d: number } | null;
}

export interface IncidentDetail extends IncidentListItem {
  description: string | null;
  analysis: unknown;
  analysisVersion: number | null;
  severityFactors: SeverityFactor[];
  textStatus: TextStatus;
  vulnerabilities: VulnerabilityDto[];
  concepts: ConceptLink[];
  coverage: CoverageItem[];
  breaches: BreachDto[];
  leakSite: LeakSiteContext;
}
