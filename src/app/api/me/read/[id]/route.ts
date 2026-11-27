import { NextRequest, NextResponse } from 'next/server';
import { prisma, UUID_PATTERN } from '@/lib/db';
import { addFlashcardsForIncident } from '@/lib/learning';
import { isOwner, sameOrigin } from '@/lib/owner';

export const dynamic = 'force-dynamic';

interface ReadingPatch {
  read?: boolean;
  bookmarked?: boolean;
  note?: string;
}

function parsePatch(body: unknown): ReadingPatch | null {
  if (!body || typeof body !== 'object') return null;
  const raw = body as Record<string, unknown>;
  const patch: ReadingPatch = {};
  if (raw.read !== undefined) {
    if (typeof raw.read !== 'boolean') return null;
    patch.read = raw.read;
  }
  if (raw.bookmarked !== undefined) {
    if (typeof raw.bookmarked !== 'boolean') return null;
    patch.bookmarked = raw.bookmarked;
  }
  if (raw.note !== undefined) {
    if (typeof raw.note !== 'string') return null;
    patch.note = raw.note.slice(0, 5000);
  }
  return Object.keys(patch).length ? patch : null;
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  if (!isOwner()) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  if (!UUID_PATTERN.test(params.id)) return NextResponse.json({ error: 'Story not found' }, { status: 404 });

  let patch: ReadingPatch | null = null;
  try {
    patch = parsePatch(await request.json());
  } catch {
    patch = null;
  }
  if (!patch) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

  const exists = await prisma.incident.findUnique({ where: { id: params.id }, select: { id: true } });
  if (!exists) return NextResponse.json({ error: 'Story not found' }, { status: 404 });

  const data = {
    ...(patch.read !== undefined ? { readAt: patch.read ? new Date() : null } : {}),
    ...(patch.bookmarked !== undefined ? { bookmarked: patch.bookmarked } : {}),
    ...(patch.note !== undefined ? { note: patch.note.trim() || null } : {}),
  };

  try {
    const log = await prisma.readingLog.upsert({
      where: { incidentId: params.id },
      create: { incidentId: params.id, ...data },
      update: data,
    });
    const cardsAdded = patch.read ? await addFlashcardsForIncident(params.id) : 0;
    return NextResponse.json({ data: { read: Boolean(log.readAt), bookmarked: log.bookmarked, note: log.note ?? '', cardsAdded } });
  } catch (error: unknown) {
    console.error('❌ Saving reading log failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not save' }, { status: 500 });
  }
}
