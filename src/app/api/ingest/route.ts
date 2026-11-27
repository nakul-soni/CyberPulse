import { NextRequest, NextResponse } from 'next/server';
import { isAuthorized } from '@/lib/auth';
import { ingestFeeds } from '@/lib/pipeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(request: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const stats = await ingestFeeds('api');
    return NextResponse.json({ success: true, stats });
  } catch (error: unknown) {
    console.error('❌ Ingestion via API failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ success: false, error: 'Ingestion failed' }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
