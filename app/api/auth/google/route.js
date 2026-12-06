import { verifyGoogleCredential, upsertUser, createSession, sessionCookie, googleClientId } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// POST { credential } (the ID token from Google's button) -> signs the user in and sets the session cookie.
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  let profile;
  try {
    profile = await verifyGoogleCredential(body?.credential, googleClientId());
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : 'Sign-in failed' }, { status: 401 });
  }
  try {
    const user = await upsertUser(profile);
    const token = await createSession(user.id);
    return Response.json({ ok: true, user }, { headers: { 'Set-Cookie': sessionCookie(request, token) } });
  } catch {
    return Response.json({ error: 'Database not reachable' }, { status: 503 });
  }
}
