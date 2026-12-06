// Account helpers: cookies, session tokens, profile text and the Google token checks (Google is mocked).
import test from 'node:test';
import assert from 'node:assert/strict';
import { cookieFromHeader, hashToken, newToken, cleanProfileText, sessionCookie, clearCookie, verifyGoogleCredential, SESSION_COOKIE } from '../lib/auth.js';

const req = (url, headers = {}) => ({ url, headers: new Headers(headers) });

test('session tokens are long, random and hashed for storage', () => {
  const a = newToken();
  const b = newToken();
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, b);
  assert.match(hashToken(a), /^[0-9a-f]{64}$/);
  assert.notEqual(hashToken(a), a);
  assert.equal(hashToken(a), hashToken(a));
});

test('the session cookie is found among other cookies and ignores look-alikes', () => {
  assert.equal(cookieFromHeader(`a=1; ${SESSION_COOKIE}=abc123; b=2`), 'abc123');
  assert.equal(cookieFromHeader(`x${SESSION_COOKIE}=nope`), null);
  assert.equal(cookieFromHeader(`${SESSION_COOKIE}x=nope`), null);
  assert.equal(cookieFromHeader(''), null);
  assert.equal(cookieFromHeader(null), null);
  assert.equal(cookieFromHeader(`${SESSION_COOKIE}=%E0%A4%A`), null, 'a broken escape is not a session');
});

test('the cookie is HttpOnly, Lax, and Secure on https only', () => {
  const https = sessionCookie(req('https://chotu.example/api/x'), 'tok');
  assert.match(https, /HttpOnly/);
  assert.match(https, /SameSite=Lax/);
  assert.match(https, /Secure/);
  assert.match(https, /Max-Age=2592000/);
  assert.doesNotMatch(sessionCookie(req('http://localhost:3000/api/x'), 'tok'), /Secure/);
  assert.match(sessionCookie(req('http://internal/api/x', { 'x-forwarded-proto': 'https' }), 'tok'), /Secure/, 'behind a proxy');
  assert.match(clearCookie(req('https://chotu.example/')), /Max-Age=0/);
});

test('profile text is trimmed, collapsed and length limited', () => {
  assert.equal(cleanProfileText('  Ramesh   Sharma ', 60), 'Ramesh Sharma');
  assert.equal(cleanProfileText('दुकान', 80), 'दुकान');
  assert.equal(cleanProfileText('', 60), null);
  assert.equal(cleanProfileText('   ', 60), null);
  assert.equal(cleanProfileText('x'.repeat(61), 60), null);
  assert.equal(cleanProfileText('x'.repeat(60), 60), 'x'.repeat(60));
  assert.equal(cleanProfileText(42, 60), null);
  assert.equal(cleanProfileText(null, 60), null);
});

const CLIENT = '123-abc.apps.googleusercontent.com';
const goodInfo = () => ({ aud: CLIENT, iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 3600), email_verified: 'true', sub: '1099', email: 'Shop@Example.com', name: 'Shop Owner', picture: 'https://p/x.png' });
async function withGoogle(response, fn) {
  const real = globalThis.fetch;
  globalThis.fetch = async () => response;
  try {
    return await fn();
  } finally {
    globalThis.fetch = real;
  }
}
const ok = (body) => ({ ok: true, json: async () => body });
const CRED = 'x'.repeat(40);

test('a valid Google token gives the account details', async () => {
  const p = await withGoogle(ok(goodInfo()), () => verifyGoogleCredential(CRED, CLIENT));
  assert.deepEqual(p, { sub: '1099', email: 'shop@example.com', name: 'Shop Owner', picture: 'https://p/x.png' });
});

test('Google tokens that are for another app, expired, unverified or from elsewhere are refused', async () => {
  const bad = [
    { aud: 'someone-elses-client' }, { iss: 'https://evil.example' }, { exp: String(Math.floor(Date.now() / 1000) - 10) },
    { email_verified: 'false' }, { sub: '' }, { email: '' },
  ];
  for (const change of bad) {
    await assert.rejects(withGoogle(ok({ ...goodInfo(), ...change }), () => verifyGoogleCredential(CRED, CLIENT)), Error, JSON.stringify(change));
  }
  await assert.rejects(withGoogle({ ok: false, json: async () => ({}) }, () => verifyGoogleCredential(CRED, CLIENT)), /rejected/);
});

test('sign-in without a configured client id or with a malformed credential never reaches Google', async () => {
  let called = false;
  const real = globalThis.fetch;
  globalThis.fetch = async () => {
    called = true;
    return ok(goodInfo());
  };
  try {
    await assert.rejects(verifyGoogleCredential(CRED, ''), /not configured/);
    await assert.rejects(verifyGoogleCredential('short', CLIENT), /Invalid/);
    await assert.rejects(verifyGoogleCredential(undefined, CLIENT), /Invalid/);
    await assert.rejects(verifyGoogleCredential('x'.repeat(5000), CLIENT), /Invalid/);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = real;
  }
});

test('the Google client id placeholder from .env.example is treated as not configured', async () => {
  const { googleClientId } = await import('../lib/auth.js');
  const keep = process.env.GOOGLE_CLIENT_ID;
  try {
    for (const [value, expected] of [
      ['', null], ['   ', null], ['your-google-client-id.apps.googleusercontent.com', null], ['not-a-client-id', null],
      ['1234567890-abc.apps.googleusercontent.com', '1234567890-abc.apps.googleusercontent.com'],
      ['  1234567890-abc.apps.googleusercontent.com  ', '1234567890-abc.apps.googleusercontent.com'],
    ]) {
      process.env.GOOGLE_CLIENT_ID = value;
      assert.equal(googleClientId(), expected, value);
    }
  } finally {
    if (keep === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = keep;
  }
});
