import { googleClientId } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';

// What the login page needs to know. The Google client id is public by design (it is in every Google button).
export async function GET() {
  return Response.json({
    googleClientId: googleClientId(),
    devLogin: process.env.AUTH_DEV_LOGIN === '1',
  });
}
