import { upsertUser, createSession, sessionCookie } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';

// Test-only sign-in WITHOUT Google, for local development and automated tests. It does nothing unless the
// server was started with AUTH_DEV_LOGIN=1, which must never be set on a public deployment.
export async function POST(request) {
  if (process.env.AUTH_DEV_LOGIN !== '1') return Response.json({ error: 'Not found' }, { status: 404 });
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]{1,64}@[^\s@]{1,100}\.[^\s@]{2,}$/.test(email)) return Response.json({ error: 'A valid email is required' }, { status: 400 });
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 60) : '';
  try {
    const user = await upsertUser({ sub: `dev:${email}`, email, name, picture: null });
    const token = await createSession(user.id);
    return Response.json({ ok: true, user }, { headers: { 'Set-Cookie': sessionCookie(request, token) } });
  } catch {
    return Response.json({ error: 'Database not reachable' }, { status: 503 });
  }
}
