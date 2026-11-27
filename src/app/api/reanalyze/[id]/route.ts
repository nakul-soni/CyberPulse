import { NextResponse } from 'next/server';
import { isAuthorized } from '@/lib/auth';
import { UUID_PATTERN } from '@/lib/db';
import { reanalyzeIncident } from '@/lib/pipeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: { id: string } }) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!UUID_PATTERN.test(params.id)) {
    return NextResponse.json({ success: false, error: 'Incident not found' }, { status: 404 });
  }
  try {
    const result = await reanalyzeIncident(params.id);
    if (result === 'not_found') {
      return NextResponse.json({ success: false, error: 'Incident not found' }, { status: 404 });
    }
    return NextResponse.json({ success: result === 'analyzed', result });
  } catch (error: unknown) {
    console.error(`❌ Reanalyze ${params.id} failed:`, error instanceof Error ? error.message : error);
    return NextResponse.json({ success: false, error: 'Reanalysis failed' }, { status: 500 });
  }
}
