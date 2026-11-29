import { NextResponse } from 'next/server';
import { accessDecision } from './lib/access.js';

// Optional password gate, see lib/access.js. With no APP_PASSWORD (the default) this does nothing.
export function middleware(request) {
  const decision = accessDecision(
    { password: process.env.APP_PASSWORD, requirePassword: process.env.REQUIRE_PASSWORD === '1' },
    request.headers.get('authorization')
  );
  if (decision === 'open' || decision === 'allowed') return NextResponse.next();
  if (decision === 'locked') {
    return new NextResponse('This deployment is locked until APP_PASSWORD is set.', { status: 503 });
  }
  return new NextResponse('Password required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Chotu Khata", charset="UTF-8"' },
  });
}

export const config = { matcher: '/((?!_next/static|_next/image|favicon.ico).*)' };
