import { SESSION_COOKIE, cookieFromHeader, deleteSession, clearCookie } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    await deleteSession(cookieFromHeader(request.headers.get('cookie'), SESSION_COOKIE));
  } catch {
    /* the cookie is cleared either way */
  }
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': clearCookie(request) } });
}
