import { NextRequest, NextResponse } from 'next/server';
import {
  checkPassword,
  clearLoginAttempts,
  createSessionToken,
  loginRateLimited,
  OWNER_COOKIE,
  ownerConfigured,
  sameOrigin,
} from '@/lib/owner';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  if (!ownerConfigured()) {
    return NextResponse.json({ error: 'Sign-in is not set up. Add OWNER_PASSWORD and SESSION_SECRET to .env.' }, { status: 503 });
  }
  const key = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.ip || 'local';
  if (loginRateLimited(key)) {
    return NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 });
  }

  let password = '';
  try {
    const body = (await request.json()) as { password?: unknown };
    password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  if (!checkPassword(password)) {
    console.warn('⚠️ Failed owner sign-in attempt');
    return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
  }

  clearLoginAttempts(key);
  const session = createSessionToken();
  const response = NextResponse.json({ success: true });
  response.cookies.set(OWNER_COOKIE, session.value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: session.maxAge,
  });
  return response;
}
