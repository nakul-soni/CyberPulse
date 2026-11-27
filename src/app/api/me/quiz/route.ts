import { NextRequest, NextResponse } from 'next/server';
import { findTerm } from '@/knowledge/glossary';
import { prisma, UUID_PATTERN } from '@/lib/db';
import { requeueConcept } from '@/lib/learning';
import { isOwner, sameOrigin } from '@/lib/owner';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  if (!isOwner()) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
  const key = typeof body.key === 'string' && /^[a-z]+:[\w.:-]{1,80}$/i.test(body.key) ? body.key : null;
  const correct = typeof body.correct === 'boolean' ? body.correct : null;
  const incidentId = typeof body.incidentId === 'string' && UUID_PATTERN.test(body.incidentId) ? body.incidentId : null;
  const conceptSlug = typeof body.conceptSlug === 'string' && findTerm(body.conceptSlug) ? body.conceptSlug : null;
  if (!key || correct === null) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

  try {
    if (incidentId && !(await prisma.incident.findUnique({ where: { id: incidentId }, select: { id: true } }))) {
      return NextResponse.json({ error: 'Story not found' }, { status: 404 });
    }
    await prisma.quizAttempt.create({ data: { questionKey: key, incidentId, conceptSlug, correct } });
    if (!correct && conceptSlug) await requeueConcept(conceptSlug);
    return NextResponse.json({ data: { recorded: true, requeued: !correct && Boolean(conceptSlug) } });
  } catch (error: unknown) {
    console.error('❌ Recording quiz answer failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not save' }, { status: 500 });
  }
}
