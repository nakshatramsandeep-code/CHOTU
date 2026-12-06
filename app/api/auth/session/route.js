import { getUser } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';

// Public and quiet: tells the landing and login pages whether someone is signed in, without a 401 in the console.
export async function GET(request) {
  try {
    return Response.json({ signedIn: Boolean(await getUser(request)) });
  } catch {
    return Response.json({ signedIn: false });
  }
}
