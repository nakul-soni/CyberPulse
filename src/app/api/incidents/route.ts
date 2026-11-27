import { NextResponse } from 'next/server';
import { getIncidents, parseRange, parseSeverity } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10) || 1;
    const limit = Math.min(50, parseInt(searchParams.get('limit') || '20', 10) || 20);
    const search = searchParams.get('query')?.trim().slice(0, 200) || undefined;

    const result = await getIncidents({
      page,
      limit,
      severity: parseSeverity(searchParams.get('severity')),
      attackType: searchParams.get('attack_type')?.slice(0, 100) || undefined,
      search,
      range: parseRange(searchParams.get('range')),
      exploitedOnly: searchParams.get('exploited') === 'true',
    });

    const safeLimit = Math.max(1, limit);
    return NextResponse.json({
      data: result.incidents,
      pagination: {
        total: result.total,
        page,
        limit: safeLimit,
        totalPages: Math.ceil(result.total / safeLimit),
      },
    });
  } catch (error: unknown) {
    console.error('❌ GET /api/incidents failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Failed to fetch incidents' }, { status: 500 });
  }
}
