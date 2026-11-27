import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

export const OWNER_COOKIE = 'cp_owner';
export const LEVEL_COOKIE = 'cp_level';
const SESSION_DAYS = 30;

export type ReadingLevel = 'beginner' | 'practitioner';

function sessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET?.trim();
  return secret && secret.length >= 32 ? secret : null;
}

export function ownerConfigured(): boolean {
  const password = process.env.OWNER_PASSWORD ?? '';
  return password.length >= 8 && sessionSecret() !== null;
}

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

export function checkPassword(input: string): boolean {
  const expected = process.env.OWNER_PASSWORD ?? '';
  if (expected.length < 8 || !sessionSecret()) return false;
  return timingSafeEqual(digest(input), digest(expected));
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

export function createSessionToken(now = Date.now()): { value: string; maxAge: number } {
  const secret = sessionSecret();
  if (!secret) throw new Error('SESSION_SECRET is not configured');
  const payload = `owner.${now + SESSION_DAYS * 86400000}`;
  return { value: `${payload}.${sign(payload, secret)}`, maxAge: SESSION_DAYS * 86400 };
}

export function verifySessionToken(token: string | undefined, now = Date.now()): boolean {
  const secret = sessionSecret();
  if (!secret || !token) return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'owner') return false;
  const expires = Number(parts[1]);
  if (!Number.isFinite(expires) || expires < now) return false;
  const expected = Buffer.from(sign(`${parts[0]}.${parts[1]}`, secret));
  const provided = Buffer.from(parts[2]);
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

export function isOwner(): boolean {
  return verifySessionToken(cookies().get(OWNER_COOKIE)?.value);
}

export function readingLevel(): ReadingLevel {
  return cookies().get(LEVEL_COOKIE)?.value === 'practitioner' ? 'practitioner' : 'beginner';
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return request.headers.get('sec-fetch-site') !== 'cross-site';
  try {
    return new URL(origin).host === new URL(request.url).host || new URL(origin).host === request.headers.get('host');
  } catch {
    return false;
  }
}

const attempts = new Map<string, { count: number; resetAt: number }>();

export function loginRateLimited(key: string, now = Date.now()): boolean {
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  entry.count++;
  return entry.count > 5;
}

export function clearLoginAttempts(key: string): void {
  attempts.delete(key);
}
