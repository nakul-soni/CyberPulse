import { NextResponse } from 'next/server';
import { getIncidentDetail } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const incident = await getIncidentDetail(params.id);
    if (!incident) {
      return NextResponse.json({ error: 'Incident not found' }, { status: 404 });
    }
    return NextResponse.json({ data: incident });
  } catch (error: unknown) {
    console.error('❌ GET /api/incidents/[id] failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to fetch incident' }, { status: 500 });
  }
}
