import { findTerm } from '../knowledge/glossary';
import { prisma } from './db';

export function validConceptSlugs(slugs: unknown): string[] {
  if (!Array.isArray(slugs)) return [];
  return Array.from(new Set(slugs.filter((s): s is string => typeof s === 'string' && Boolean(findTerm(s))))).slice(0, 50);
}

export async function addFlashcards(slugs: string[]): Promise<number> {
  const valid = validConceptSlugs(slugs);
  if (valid.length === 0) return 0;
  const result = await prisma.flashcard.createMany({ data: valid.map((conceptSlug) => ({ conceptSlug })), skipDuplicates: true });
  return result.count;
}

export async function addFlashcardsForIncident(incidentId: string): Promise<number> {
  const concepts = await prisma.incidentConcept.findMany({ where: { incidentId }, select: { conceptSlug: true } });
  return addFlashcards(concepts.map((c) => c.conceptSlug));
}

export async function requeueConcept(slug: string): Promise<void> {
  if (!findTerm(slug)) return;
  await prisma.flashcard.upsert({
    where: { conceptSlug: slug },
    create: { conceptSlug: slug },
    update: { dueAt: new Date() },
  });
}
