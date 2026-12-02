import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Bug,
  ExternalLink,
  FileText,
  GraduationCap,
  Database,
  Lightbulb,
  ListChecks,
  Newspaper,
  Quote,
  ShieldCheck,
  Swords,
  Users,
} from 'lucide-react';
import { BreachRecords, CoverageList, LeakSiteFacts } from './IntelPanels';
import { ExploitedChip, SeverityBadge, cn } from './SeverityBadge';
import { ReadingActions, type ReadingState } from './ReadingActions';
import { StoryQuiz } from './learn/StoryQuiz';
import { formatMoney, LOSS_LABEL } from '@/agents/risk-severity-agent';
import { ATTACK_EXPLAINERS } from '@/knowledge/attack-types';
import { cvssHeadline, decodeCvssVector } from '@/knowledge/cvss';
import { explainCwe } from '@/knowledge/cwe';
import { findTerm } from '@/knowledge/glossary';
import { findActorBySlug } from '@/knowledge/threat-actors';
import { hostOf, longDate, timeAgo } from '@/lib/format';
import type { ReadingLevel } from '@/lib/owner';
import type { QuizQuestion } from '@/lib/quiz';
import { SEVERITY_STYLE } from '@/lib/severity';
import type { FactorSource, IncidentDetail as IncidentDetailData, StoryAnalysis, VulnerabilityDto } from '@/lib/types';
import { ANALYSIS_VERSION } from '@/lib/types';

const AUDIENCE_LABELS: Record<string, string> = {
  individuals: 'Everyday users',
  developers: 'Developers',
  enterprises: 'Businesses',
  healthcare: 'Healthcare',
  finance: 'Finance',
  government: 'Government',
  critical_infrastructure: 'Critical infrastructure',
};

const EXPLOITATION_LABELS: Record<StoryAnalysis['exploitation']['status'], string> = {
  actively_exploited: 'Yes, attackers are using it',
  proof_of_concept: 'Proof-of-concept exploit exists',
  not_exploited: 'No exploitation reported',
  not_disclosed: 'Not mentioned',
};

const DATA_LABELS: Record<string, string> = {
  credentials: 'passwords / credentials',
  personal_info: 'personal details',
  financial: 'financial data',
  health: 'health records',
  government_id: 'government IDs',
  source_code: 'source code',
  internal_documents: 'internal documents',
  other: 'other data',
};

const SSVC_EXPLOITATION: Record<NonNullable<VulnerabilityDto['ssvcExploitation']>, string> = {
  active: 'Being exploited',
  poc: 'Public exploit code exists',
  none: 'No evidence of exploitation',
};

const SSVC_AUTOMATABLE: Record<NonNullable<VulnerabilityDto['ssvcAutomatable']>, string> = {
  yes: 'Yes, attacks can be scripted at scale',
  no: 'No, each target takes manual work',
};

const SSVC_IMPACT: Record<NonNullable<VulnerabilityDto['ssvcTechnicalImpact']>, string> = {
  total: 'Total control of the system',
  partial: 'Partial: limited access or data',
};

const quoted = (text: string): string => `“${text.trim().replace(/^["“”']+|["“”']+$/g, '')}”`;

const attackUrl = (id: string) => `https://attack.mitre.org/techniques/${id.replace('.', '/')}/`;

function SourceTag({ source }: { source: FactorSource | 'Explainer' }) {
  const official = source !== 'Article' && source !== 'Explainer';
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
        official ? 'border-sev-low/40 bg-sev-low/10 text-fg' : source === 'Article' ? 'border-accent/40 bg-accent/10 text-fg' : 'border-line bg-surface-2 text-muted'
      )}
    >
      {official && <BadgeCheck className="h-3 w-3" aria-hidden="true" />}
      {official ? source : source === 'Article' ? 'From the article' : 'General explainer'}
    </span>
  );
}

function Evidence({ text, url }: { text: string; url: string }) {
  return (
    <details className="group mt-2">
      <summary className="inline-flex cursor-pointer select-none items-center gap-1.5 text-xs font-medium text-subtle hover:text-accent">
        <Quote className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="group-open:hidden">Show the sentence</span>
        <span className="hidden group-open:inline">Hide</span>
      </summary>
      <blockquote className="mt-2 rounded-r-lg border-l-2 border-accent bg-accent/[0.05] py-2 pl-3 pr-2 text-sm italic leading-relaxed text-muted">
        {quoted(text)}{' '}
        <a href={url} target="_blank" rel="noopener noreferrer" className="not-italic text-xs font-medium text-accent hover:underline">
          in context ↗
        </a>
      </blockquote>
    </details>
  );
}

function Section({ id, title, icon, aside, children }: { id?: string; title: string; icon: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight">
          <span className="text-subtle">{icon}</span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function RiskGauge({ score, severity }: { score: number | null; severity: IncidentDetailData['severity'] }) {
  const style = SEVERITY_STYLE[severity ?? 'Unrated'];
  const circumference = Math.PI * 52;
  const filled = score != null ? (score / 100) * circumference : 0;
  return (
    <div className="relative mx-auto w-48" role="img" aria-label={score != null ? `Risk score ${score} out of 100, ${severity}` : 'Unrated'}>
      <svg viewBox="0 0 128 72" className="w-full">
        <path d="M12 66 A52 52 0 0 1 116 66" fill="none" strokeWidth="10" strokeLinecap="round" className={cn('stroke-current opacity-15', style.text)} />
        {score != null && (
          <path d="M12 66 A52 52 0 0 1 116 66" fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${filled} ${circumference}`} className={cn('stroke-current', style.text)} />
        )}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="tabular font-display text-4xl font-extrabold leading-none tracking-tight">{score ?? '—'}</p>
        <p className="mt-1 text-xs text-subtle">{score != null ? 'risk score / 100' : 'not enough evidence'}</p>
      </div>
    </div>
  );
}

function FactTile({ label, value, evidence, url, emphasis }: { label: string; value: string | null; evidence?: string | null; url: string; emphasis?: boolean }) {
  return (
    <div className={cn('rounded-xl border p-4', value ? 'border-line bg-surface' : 'border-dashed border-line bg-transparent', emphasis && value && 'border-sev-critical/40 bg-sev-critical/[0.05]')}>
      <dt className="text-xs font-medium text-subtle">{label}</dt>
      <dd className={cn('mt-1 text-[15px] leading-snug', value ? 'font-semibold text-fg' : 'italic text-subtle')}>{value ?? 'Not mentioned'}</dd>
      {value && evidence && <Evidence text={evidence} url={url} />}
    </div>
  );
}

function VulnerabilityCards({ vulns, level }: { vulns: VulnerabilityDto[]; level: ReadingLevel }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {vulns.map((v) => {
        const headline = cvssHeadline(v.cvssVector);
        const metrics = decodeCvssVector(v.cvssVector);
        const weaknesses = v.cweIds.map((id) => explainCwe(id)).filter((c): c is NonNullable<typeof c> => c !== null);
        return (
          <li key={v.cveId} className={cn('rounded-xl border p-4', v.kev ? 'border-sev-critical/40 bg-sev-critical/[0.05]' : 'border-line bg-surface')}>
            <div className="flex items-start justify-between gap-3">
              <a href={`https://nvd.nist.gov/vuln/detail/${v.cveId}`} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-mono text-sm font-semibold hover:text-accent">
                {v.cveId}
              </a>
              {v.cvssScore != null ? (
                <span className="tabular whitespace-nowrap rounded-full border border-line bg-bg px-2 py-0.5 font-mono text-xs" title={v.cvssSource ? `Score from ${v.cvssSource}` : undefined}>
                  CVSS <strong>{v.cvssScore.toFixed(1)}</strong>
                </span>
              ) : (
                <span className="text-xs italic text-subtle">
                  {v.recordState === 'REJECTED' ? 'CVE rejected' : v.nvdStatus || v.recordState ? 'not scored yet' : 'lookup pending'}
                </span>
              )}
            </div>
            {v.cvssScore != null && v.cvssFrom === 'cve_record' && (
              <p className="mt-1 text-[11px] text-subtle">Score from {v.cvssSource ?? 'the CVE record'} via CVE.org; NVD hasn’t scored it yet.</p>
            )}
            {v.cvssScore != null && v.cvssFrom === 'nvd' && v.cvssSource && v.cvssSource !== 'NVD' && (
              <p className="mt-1 text-[11px] text-subtle">Score supplied by the reporting organisation ({v.cvssSource}), as listed by NVD.</p>
            )}
            {v.description && <p className="mt-2 line-clamp-3 text-sm text-muted">{v.description}</p>}
            {headline && (
              <p className="mt-2 text-sm">
                <span className="font-semibold">In plain words:</span> <span className="text-muted">{headline}.</span>
              </p>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div>
                <dt className="text-subtle">Exploited in the wild</dt>
                <dd className="mt-0.5 font-semibold">
                  {v.kev ? `Yes · KEV since ${v.kevDateAdded}` : v.ssvcExploitation === 'active' ? 'Yes · per CISA SSVC' : 'Not in CISA KEV'}
                </dd>
              </div>
              <div>
                <dt className="text-subtle">Chance of exploit (30 days)</dt>
                <dd className="tabular mt-0.5 font-semibold">{v.epss != null ? `${(v.epss * 100).toFixed(1)}%` : '—'}</dd>
              </div>
            </dl>
            {v.kevRansomwareUse?.toLowerCase() === 'known' && <p className="mt-2 text-xs font-semibold text-fg">⚠ Used in ransomware campaigns</p>}
            {v.ssvcExploitation && (
              <div className="mt-3 border-t border-line pt-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold">
                  <BadgeCheck className="h-3.5 w-3.5 text-sev-low" aria-hidden="true" /> CISA’s assessment (SSVC)
                  {v.ssvcAssessedAt && <span className="font-normal text-subtle">· {v.ssvcAssessedAt}</span>}
                </p>
                <dl className="mt-1.5 space-y-1">
                  <div className="flex gap-2">
                    <dt className="w-24 shrink-0 text-subtle">Exploitation</dt>
                    <dd className={cn(v.ssvcExploitation === 'active' && 'font-semibold text-fg')}>{SSVC_EXPLOITATION[v.ssvcExploitation]}</dd>
                  </div>
                  {v.ssvcAutomatable && (
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 text-subtle">Automatable</dt>
                      <dd>{SSVC_AUTOMATABLE[v.ssvcAutomatable]}</dd>
                    </div>
                  )}
                  {v.ssvcTechnicalImpact && (
                    <div className="flex gap-2">
                      <dt className="w-24 shrink-0 text-subtle">Impact</dt>
                      <dd>{SSVC_IMPACT[v.ssvcTechnicalImpact]}</dd>
                    </div>
                  )}
                </dl>
                <Link href="/learn/ssvc" className="mt-1.5 inline-block text-subtle hover:text-accent">What is SSVC? →</Link>
              </div>
            )}
            {weaknesses.length > 0 && (
              <div className="mt-3 space-y-1 border-t border-line pt-3 text-xs">
                {weaknesses.slice(0, 2).map((w) => (
                  <p key={w.id}>
                    <span className="font-semibold">Weakness: {w.name}</span>
                    {level === 'practitioner' && (
                      <a className="ml-1 font-mono text-subtle hover:text-accent" href={`https://cwe.mitre.org/data/definitions/${w.id.slice(4)}.html`} target="_blank" rel="noopener noreferrer">
                        {w.id}
                      </a>
                    )}
                    <span className="block text-muted">{w.plain}</span>
                  </p>
                ))}
              </div>
            )}
            {level === 'practitioner' && metrics.length > 0 && (
              <details className="mt-3 text-xs">
                <summary className="cursor-pointer text-subtle hover:text-fg">Decode the CVSS vector</summary>
                <p className="mt-2 break-all font-mono text-subtle">{v.cvssVector}</p>
                <dl className="mt-2 space-y-1">
                  {metrics.map((m) => (
                    <div key={m.metric} className="flex gap-2">
                      <dt className={cn('w-36 shrink-0', m.risky ? 'font-semibold text-fg' : 'text-subtle')}>
                        {m.metric}: {m.value}
                      </dt>
                      <dd className="text-muted">{m.plain}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
            {v.kevRequiredAction && level === 'practitioner' && (
              <p className="mt-2 line-clamp-2 text-xs text-subtle" title={v.kevRequiredAction}>
                CISA: {v.kevRequiredAction}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function LearnPanel({
  incident,
  analysis,
  level,
  quiz,
  isOwner,
}: {
  incident: IncidentDetailData;
  analysis: StoryAnalysis | null;
  level: ReadingLevel;
  quiz: QuizQuestion[];
  isOwner: boolean;
}) {
  const explainer = analysis ? ATTACK_EXPLAINERS[analysis.incident_type] : null;
  const concepts = incident.concepts
    .map((c) => ({ link: c, term: findTerm(c.slug) }))
    .filter((c): c is { link: typeof c.link; term: NonNullable<typeof c.term> } => Boolean(c.term));
  const actor = analysis?.threat_actor?.slug ? findActorBySlug(analysis.threat_actor.slug) : null;
  const techniques = concepts.map((c) => c.term.attack).filter((a): a is NonNullable<typeof a> => Boolean(a));
  const beginner = level === 'beginner';
  const showExplainer = explainer && analysis?.incident_type !== 'other';

  if (!showExplainer && concepts.length === 0 && !actor && quiz.length === 0) return null;

  return (
    <Section id="learn" title="Learn from this story" icon={<GraduationCap className="h-5 w-5" />} aside={<SourceTag source="Explainer" />}>
      <div className="space-y-6">
        {showExplainer && explainer && (
          <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <p className="eyebrow">What is this?</p>
            <h3 className="mt-1 font-display text-2xl font-bold tracking-tight">{explainer.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{explainer.oneLiner}</p>
            <p className={cn('mt-4 flex gap-2 rounded-xl p-3 text-sm', beginner ? 'bg-accent/10 text-fg' : 'bg-surface-2 text-muted')}>
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>
                <span className="font-semibold">Think of it like this:</span> {explainer.analogy}
              </span>
            </p>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-semibold">
                  <Swords className="h-4 w-4 text-subtle" aria-hidden="true" />
                  {explainer.stepsTitle}
                </h4>
                <ol className="mt-3 space-y-2.5">
                  {explainer.steps.map((step, i) => (
                    <li key={i} className="flex gap-3 text-sm text-muted">
                      <span className="tabular flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 font-mono text-[11px] font-bold text-fg">{i + 1}</span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <h4 className="flex items-center gap-2 text-sm font-semibold">
                  <ShieldCheck className="h-4 w-4 text-subtle" aria-hidden="true" />
                  How it’s stopped
                </h4>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-subtle">For you</p>
                <ul className="mt-1.5 space-y-1.5 text-sm text-muted">
                  {explainer.defendYou.map((d, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden="true">•</span>
                      {d}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-subtle">For organizations</p>
                <ul className="mt-1.5 space-y-1.5 text-sm text-muted">
                  {explainer.defendOrg.map((d, i) => (
                    <li key={i} className="flex gap-2">
                      <span aria-hidden="true">•</span>
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {concepts.length > 0 && (
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <BookOpen className="h-4 w-4 text-subtle" aria-hidden="true" /> Concepts in this story
            </h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {concepts.map(({ link, term }) => (
                <li key={term.slug}>
                  <details className="group h-full rounded-xl border border-line bg-surface p-4 open:border-line-strong">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-3">
                      <span>
                        <span className="font-semibold text-fg">{term.term}</span>
                        <span className="mt-1 block text-sm text-muted">{term.short}</span>
                      </span>
                      <span className="mt-0.5 shrink-0 text-xs text-subtle group-open:hidden">More</span>
                    </summary>
                    <div className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
                      {!beginner && <p className="text-muted">{term.detail}</p>}
                      {term.analogy && (
                        <p className="flex gap-2 text-muted">
                          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                          {term.analogy}
                        </p>
                      )}
                      {link.evidence && (
                        <p className="text-xs text-subtle">
                          <span className="font-semibold">In this story:</span> {quoted(link.evidence.length > 220 ? `${link.evidence.slice(0, 220)}…` : link.evidence)}
                        </p>
                      )}
                      <Link href={`/learn/${term.slug}`} className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                        Open the lesson <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </div>
        )}

        {actor && (
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="eyebrow">Threat actor named in this story</p>
            <h3 className="mt-1 font-display text-lg font-semibold">
              {actor.name}
              <span className="ml-2 text-xs font-normal text-subtle">
                {actor.kind === 'nation-state' ? `Nation-state · ${actor.origin}` : actor.kind === 'ransomware' ? 'Ransomware group' : 'Cybercrime group'}
              </span>
            </h3>
            <p className="mt-1 text-sm text-muted">{actor.summary}</p>
            {!beginner && actor.aliases.length > 1 && <p className="mt-2 text-xs text-subtle">Also known as: {actor.aliases.filter((a) => a !== actor.name).join(', ')}</p>}
            {!beginner && actor.mitreId && (
              <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline" href={`https://attack.mitre.org/groups/${actor.mitreId}/`} target="_blank" rel="noopener noreferrer">
                MITRE ATT&CK profile {actor.mitreId} <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}

        {!beginner && techniques.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold">MITRE ATT&CK techniques related to this story</h3>
            <ul className="flex flex-wrap gap-2">
              {Array.from(new Map(techniques.map((t) => [t.id, t])).values()).map((t) => (
                <li key={t.id}>
                  <a href={attackUrl(t.id)} target="_blank" rel="noopener noreferrer" className="chip hover:border-line-strong">
                    <span className="font-mono">{t.id}</span> {t.name}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-subtle">Mapped from the concepts above as a starting point for study — not a forensic finding.</p>
          </div>
        )}

        <StoryQuiz incidentId={incident.id} questions={quiz} isOwner={isOwner} />
      </div>
    </Section>
  );
}

function KeyFacts({ analysis, url }: { analysis: StoryAnalysis; url: string }) {
  const loss = analysis.financial_loss;
  return (
    <Section title="Key facts" icon={<ListChecks className="h-5 w-5" />} aside={<span className="text-xs text-subtle">Dashed = the article doesn’t say</span>}>
      <dl className="grid gap-3 sm:grid-cols-2">
        <FactTile label="Being exploited?" value={analysis.exploitation.status === 'not_disclosed' ? null : EXPLOITATION_LABELS[analysis.exploitation.status]} evidence={analysis.exploitation.evidence} url={url} emphasis={analysis.exploitation.status === 'actively_exploited'} />
        <FactTile label="Fix available?" value={analysis.patch ? (analysis.patch.available ? 'Yes, a fix is out' : 'No fix yet') : null} evidence={analysis.patch?.evidence} url={url} />
        <FactTile label="People or records affected" value={analysis.records_affected ? `${analysis.records_affected.value.toLocaleString('en-US')} ${analysis.records_affected.noun}` : null} evidence={analysis.records_affected?.evidence} url={url} />
        <FactTile label="Data exposed" value={analysis.data_exposed ? analysis.data_exposed.types.map((t) => DATA_LABELS[t] ?? t).join(', ') : null} evidence={analysis.data_exposed?.evidence} url={url} />
        <FactTile label="Money involved" value={loss ? `${formatMoney(loss.amount, loss.currency)} ${LOSS_LABEL[loss.kind]}` : null} evidence={loss?.evidence} url={url} emphasis={Boolean(loss && loss.amount >= 1e7 && loss.kind !== 'fine')} />
        <FactTile label="Threat actor named" value={analysis.threat_actor?.name ?? null} evidence={analysis.threat_actor?.evidence} url={url} />
        <FactTile label="Ransomware attack" value={analysis.ransomware_attack ? 'Yes' : null} evidence={analysis.ransomware_attack?.evidence} url={url} emphasis />
        <FactTile label="Services disrupted" value={analysis.service_disruption ? (analysis.service_disruption.critical_sector ? 'Yes, including essential services' : 'Yes') : null} evidence={analysis.service_disruption?.evidence} url={url} emphasis={Boolean(analysis.service_disruption?.critical_sector)} />
      </dl>
      {analysis.attack_vector && (
        <div className="mt-3 rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-subtle">How the attackers got in</p>
          <p className="mt-1 text-[15px] leading-relaxed text-fg">{quoted(analysis.attack_vector.evidence)}</p>
        </div>
      )}
    </Section>
  );
}

export function IncidentDetail({
  incident,
  level,
  isOwner,
  reading,
  quiz,
}: {
  incident: IncidentDetailData;
  level: ReadingLevel;
  isOwner: boolean;
  reading: ReadingState;
  quiz: QuizQuestion[];
}) {
  const analysis = incident.analysisVersion === ANALYSIS_VERSION && incident.analysis ? (incident.analysis as StoryAnalysis) : null;
  const sev = SEVERITY_STYLE[incident.severity ?? 'Unrated'];
  const kevCount = incident.vulnerabilities.filter((v) => v.kev).length;
  const waitingForText = !analysis && incident.textStatus === 'pending';

  return (
    <main>
      <header className="relative border-b border-line bg-surface">
        <span className={cn('absolute inset-x-0 top-0 h-1.5', sev.bar)} aria-hidden="true" />
        <div className="mx-auto max-w-page px-4 pb-10 pt-8 sm:px-6 sm:pt-10">
          <Link href="/#feed" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
            <ArrowLeft className="h-4 w-4" /> All stories
          </Link>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <SeverityBadge severity={incident.severity} score={incident.riskScore} size="md" />
            <ExploitedChip count={kevCount} />
            {incident.attackType && <span className="chip">{incident.attackType}</span>}
            {incident.vulnerabilities.length > 0 && (
              <span className="chip font-mono">
                {incident.vulnerabilities.length} CVE{incident.vulnerabilities.length === 1 ? '' : 's'}
              </span>
            )}
            {analysis && <span className="chip">{analysis.reading_minutes} min read</span>}
            {incident.alsoReportedBy.length > 0 && (
              <a href="#coverage" className="chip hover:border-line-strong">
                Reported by {incident.alsoReportedBy.length + 1} outlets
              </a>
            )}
          </div>
          <h1 className="mt-5 max-w-4xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-balance sm:text-5xl">{incident.title}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 text-sm text-muted">
            <span>
              <span className="font-semibold text-fg">{incident.source}</span> · <time dateTime={incident.publishedAt}>{longDate(incident.publishedAt)}</time>{' '}
              <span className="text-subtle" suppressHydrationWarning>
                ({timeAgo(incident.publishedAt)})
              </span>
            </span>
            <a href={incident.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-fg px-4 py-2 text-sm font-semibold text-bg transition-opacity hover:opacity-85">
              Read on {hostOf(incident.url)} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-page gap-10 px-4 pt-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-12">
          <Section title="In short" icon={<FileText className="h-5 w-5" />} aside={<SourceTag source="Article" />}>
            {analysis && analysis.summary_sentences.length > 0 ? (
              <ol className="space-y-5">
                {analysis.summary_sentences.map((sentence, i) => (
                  <li key={i} className="flex gap-4">
                    <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fg font-mono text-xs font-bold text-bg">{i + 1}</span>
                    <p className="pt-0.5 text-lg leading-relaxed text-fg text-pretty">{sentence}</p>
                  </li>
                ))}
              </ol>
            ) : incident.description ? (
              <blockquote className="rounded-r-xl border-l-2 border-line-strong bg-surface py-4 pl-5 pr-4 text-lg leading-relaxed text-fg">{incident.description}</blockquote>
            ) : (
              <p className="text-muted">No summary available. Read the original article for details.</p>
            )}
            <p className="mt-4 text-xs text-subtle">
              {waitingForText
                ? 'The full article is still being fetched; a fuller summary appears after the next update.'
                : 'These are the article’s own most important sentences, picked automatically — nothing is rewritten.'}
            </p>
          </Section>

          {analysis && <KeyFacts analysis={analysis} url={incident.url} />}

          {incident.coverage.length > 0 && (
            <Section id="coverage" title="Also reported by" icon={<Newspaper className="h-5 w-5" />}>
              <CoverageList items={incident.coverage} source={incident.source} />
            </Section>
          )}

          <LearnPanel incident={incident} analysis={analysis} level={level} quiz={quiz} isOwner={isOwner} />

          {incident.vulnerabilities.length > 0 && (
            <Section id="vulnerabilities" title={`Vulnerabilities mentioned (${incident.vulnerabilities.length})`} icon={<Bug className="h-5 w-5" />} aside={<SourceTag source="NVD" />}>
              <VulnerabilityCards vulns={incident.vulnerabilities} level={level} />
              <p className="mt-3 text-xs text-subtle">
                Scores from NVD (or the official CVE.org record while NVD catches up), exploitation status from the CISA KEV catalog and CISA’s SSVC assessment, exploit chance from FIRST EPSS.
              </p>
            </Section>
          )}

          {(incident.breaches.length > 0 || incident.leakSite.claims.length > 0 || incident.leakSite.actorActivity) && (
            <Section id="records" title="What official trackers show" icon={<Database className="h-5 w-5" />}>
              <div className="space-y-6">
                {incident.breaches.length > 0 && <BreachRecords breaches={incident.breaches} />}
                {(incident.leakSite.claims.length > 0 || incident.leakSite.actorActivity) && <LeakSiteFacts context={incident.leakSite} />}
              </div>
            </Section>
          )}

          {analysis && analysis.recommended_actions.length > 0 && (
            <Section title="What the article recommends" icon={<ShieldCheck className="h-5 w-5" />} aside={<SourceTag source="Article" />}>
              <ul className="space-y-3">
                {analysis.recommended_actions.map((action, i) => (
                  <li key={i} className="flex gap-3 text-fg">
                    <span className="mt-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-line" aria-hidden="true">
                      <span className="h-1.5 w-1.5 rounded-sm bg-accent" />
                    </span>
                    <span className="leading-relaxed">{quoted(action)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {analysis && analysis.audience.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Users className="h-4 w-4 text-subtle" aria-hidden="true" />
              <span className="text-muted">Who should pay attention:</span>
              {analysis.audience.map((a) => (
                <span key={a} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium">
                  {AUDIENCE_LABELS[a] ?? a}
                </span>
              ))}
              <span className="text-xs text-subtle">(based on what the article mentions)</span>
            </div>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start" aria-label="Rating and learning">
          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Risk rating</h2>
            <div className="mt-4">
              <RiskGauge score={incident.riskScore} severity={incident.severity} />
            </div>
            {incident.severityFactors.length > 0 ? (
              <ul className="mt-5 space-y-3 border-t border-line pt-4">
                {incident.severityFactors.map((f, i) => (
                  <li key={i} className="flex gap-3">
                    <span className={cn('tabular mt-0.5 w-8 shrink-0 font-mono text-sm', i === 0 ? 'font-bold text-fg' : 'text-subtle')}>{f.points}</span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className={cn('text-sm leading-snug', i === 0 ? 'text-fg' : 'text-muted')}>{f.label}</p>
                      <SourceTag source={f.source} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
                <strong className="text-fg">Unrated.</strong> No CVE scores, confirmed exploitation or reported impact found. We’d rather show no rating than a guessed one.
              </p>
            )}
            <p className="mt-4 text-xs text-subtle">
              The strongest signal sets the score. 90+ critical · 70+ high · 40+ medium.{' '}
              <Link href="/methodology#scoring" className="link-underline">
                Details
              </Link>
            </p>
          </section>

          <ReadingActions incidentId={incident.id} initial={reading} isOwner={isOwner} />

          <section className="rounded-2xl border border-line bg-surface-2/50 p-5 text-sm">
            <h2 className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-subtle" aria-hidden="true" /> How this page was made
            </h2>
            <ul className="mt-2 space-y-1.5 text-muted">
              <li>No AI: the summary and facts are the article’s own sentences, found by fixed rules.</li>
              <li>Read from {analysis?.source_text === 'full_article' ? 'the full article' : 'the publisher’s short excerpt only'}.</li>
              <li>Lessons and analogies are general explanations written by hand, not claims about this incident.</li>
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
