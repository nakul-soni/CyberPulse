import { NextRequest, NextResponse } from 'next/server';
import { OWNER_COOKIE, sameOrigin } from '@/lib/owner';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const response = NextResponse.json({ success: true });
  response.cookies.set(OWNER_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
  return response;
}
