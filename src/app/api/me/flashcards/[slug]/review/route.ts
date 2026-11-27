import { NextRequest, NextResponse } from 'next/server';
import { findTerm } from '@/knowledge/glossary';
import { prisma } from '@/lib/db';
import { isOwner, sameOrigin } from '@/lib/owner';
import { GRADES, NEW_CARD, schedule, type Grade } from '@/lib/spaced-repetition';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: { slug: string } }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  if (!isOwner()) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  if (!findTerm(params.slug)) return NextResponse.json({ error: 'Unknown concept' }, { status: 404 });

  let grade: Grade | null = null;
  try {
    const body = (await request.json()) as { grade?: unknown };
    grade = GRADES.includes(body.grade as Grade) ? (body.grade as Grade) : null;
  } catch {
    grade = null;
  }
  if (!grade) return NextResponse.json({ error: 'Invalid grade' }, { status: 400 });

  try {
    const current = (await prisma.flashcard.findUnique({ where: { conceptSlug: params.slug } })) ?? { ...NEW_CARD };
    const next = schedule(current, grade);
    const card = await prisma.flashcard.upsert({
      where: { conceptSlug: params.slug },
      create: { conceptSlug: params.slug, ...next, lastReviewedAt: new Date() },
      update: { ...next, lastReviewedAt: new Date() },
    });
    return NextResponse.json({ data: { intervalDays: card.intervalDays, dueAt: card.dueAt.toISOString() } });
  } catch (error: unknown) {
    console.error('❌ Flashcard review failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not save' }, { status: 500 });
  }
}
