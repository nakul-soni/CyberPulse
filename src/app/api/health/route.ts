import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: 'ok' });
  } catch (error: unknown) {
    console.error('❌ Health check failed:', error instanceof Error ? error.message : error);
    return NextResponse.json({ status: 'error' }, { status: 503 });
  }
}
