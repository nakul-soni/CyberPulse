import { NextRequest, NextResponse } from 'next/server';
import { addFlashcards, validConceptSlugs } from '@/lib/learning';
import { isOwner, sameOrigin } from '@/lib/owner';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  if (!isOwner()) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  let slugs: string[] = [];
  try {
    const body = (await request.json()) as { slugs?: unknown };
    slugs = validConceptSlugs(body.slugs);
  } catch {
    slugs = [];
  }
  if (slugs.length === 0) return NextResponse.json({ error: 'No valid concepts' }, { status: 400 });
  try {
    const added = await addFlashcards(slugs);
    return NextResponse.json({ data: { added } });
  } catch (error: unknown) {
    console.error('❌ Adding flashcards failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not save' }, { status: 500 });
  }
}
