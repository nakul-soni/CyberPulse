import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { IncidentDetail } from '@/components/IncidentDetail';
import { getIncidentDetail, prisma } from '@/lib/db';
import { isOwner, readingLevel } from '@/lib/owner';
import { generateStoryQuiz } from '@/lib/quiz';
import { ANALYSIS_VERSION, type StoryAnalysis } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const incident = await getIncidentDetail(params.id).catch(() => null);
  if (!incident) return { title: 'Story not found | CyberPulse' };
  return {
    title: `${incident.title} | CyberPulse`,
    description: incident.summary ?? incident.description ?? undefined,
  };
}

export default async function IncidentPage({ params }: { params: { id: string } }) {
  const incident = await getIncidentDetail(params.id);
  if (!incident) notFound();
  const owner = isOwner();
  const log = owner ? await prisma.readingLog.findUnique({ where: { incidentId: incident.id } }) : null;
  const quiz = generateStoryQuiz({
    incidentId: incident.id,
    analysis: incident.analysisVersion === ANALYSIS_VERSION ? (incident.analysis as StoryAnalysis) : null,
    conceptSlugs: incident.concepts.map((c) => c.slug),
    vulnerabilities: incident.vulnerabilities,
  });
  return (
    <IncidentDetail
      quiz={quiz}
      incident={incident}
      level={readingLevel()}
      isOwner={owner}
      reading={{ read: Boolean(log?.readAt), bookmarked: log?.bookmarked ?? false, note: log?.note ?? '' }}
    />
  );
}
