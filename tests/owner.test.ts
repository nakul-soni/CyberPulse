import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { checkPassword, clearLoginAttempts, createSessionToken, loginRateLimited, ownerConfigured, verifySessionToken } from '../src/lib/owner';

const saved = { password: process.env.OWNER_PASSWORD, secret: process.env.SESSION_SECRET };

beforeEach(() => {
  process.env.OWNER_PASSWORD = 'correct horse battery';
  process.env.SESSION_SECRET = 'a'.repeat(48);
});

afterEach(() => {
  if (saved.password === undefined) delete process.env.OWNER_PASSWORD;
  else process.env.OWNER_PASSWORD = saved.password;
  if (saved.secret === undefined) delete process.env.SESSION_SECRET;
  else process.env.SESSION_SECRET = saved.secret;
});

describe('owner session', () => {
  it('accepts only the configured password', () => {
    assert.equal(ownerConfigured(), true);
    assert.equal(checkPassword('correct horse battery'), true);
    assert.equal(checkPassword('wrong'), false);
  });

  it('refuses everything when not configured', () => {
    process.env.SESSION_SECRET = 'too-short';
    assert.equal(ownerConfigured(), false);
    assert.equal(checkPassword('correct horse battery'), false);
  });

  it('verifies signed tokens and rejects tampered or expired ones', () => {
    const now = Date.now();
    const { value } = createSessionToken(now);
    assert.equal(verifySessionToken(value, now), true);
    assert.equal(verifySessionToken(value.replace('owner.', 'owner.9'), now), false);
    assert.equal(verifySessionToken(`${value}x`, now), false);
    assert.equal(verifySessionToken(value, now + 31 * 86400000), false);
    process.env.SESSION_SECRET = 'b'.repeat(48);
    assert.equal(verifySessionToken(value, now), false);
  });

  it('rate-limits repeated login attempts', () => {
    const key = 'test-ip';
    clearLoginAttempts(key);
    for (let i = 0; i < 5; i++) assert.equal(loginRateLimited(key), false);
    assert.equal(loginRateLimited(key), true);
    clearLoginAttempts(key);
  });
});
