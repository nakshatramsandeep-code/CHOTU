import { NextResponse } from 'next/server';
import { accessDecision } from './lib/access.js';

const SESSION_COOKIE = 'chotu_session';

// Reachable without signing in: the home page, login, the auth endpoints, health, and the files that make the
// app installable. Everything else (the app, the API) needs a session cookie; every API route re-checks it
// against the database, this is only the fast first gate (the edge cannot query the database).
const PUBLIC_EXACT = new Set(['/', '/login', '/offline.html', '/manifest.webmanifest', '/sw.js', '/api/health', '/robots.txt']);
const PUBLIC_PREFIX = ['/api/auth/', '/icons/'];
const isPublic = (path) => PUBLIC_EXACT.has(path) || PUBLIC_PREFIX.some((p) => path.startsWith(p));

export function middleware(request) {
  // Optional password gate, see lib/access.js. With no APP_PASSWORD (the default) this does nothing.
  const decision = accessDecision(
    { password: process.env.APP_PASSWORD, requirePassword: process.env.REQUIRE_PASSWORD === '1' },
    request.headers.get('authorization')
  );
  if (decision === 'locked') {
    return new NextResponse('This deployment is locked until APP_PASSWORD is set.', { status: 503 });
  }
  if (decision === 'denied') {
    return new NextResponse('Password required', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="Chotu Khata", charset="UTF-8"' },
    });
  }

  const { pathname } = request.nextUrl;
  if (isPublic(pathname) || request.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();
  if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  const login = new URL('/login', request.url);
  return NextResponse.redirect(login);
}

export const config = { matcher: '/((?!_next/static|_next/image|favicon.ico).*)' };
