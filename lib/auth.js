// Accounts: Google sign-in -> a random session token in an HttpOnly cookie. Only the SHA-256 of the token is stored,
// so a database leak does not leak live sessions. Node runtime only (the edge middleware just checks the cookie exists).
import crypto from 'node:crypto';
import { query } from './db.js';

export const SESSION_COOKIE = 'chotu_session';
export const SESSION_DAYS = 30;

export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');
export const newToken = () => crypto.randomBytes(32).toString('hex');

export function cookieFromHeader(header, name = SESSION_COOKIE) {
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

const isHttps = (request) => {
  const proto = request.headers.get('x-forwarded-proto');
  return proto ? proto.split(',')[0].trim() === 'https' : new URL(request.url).protocol === 'https:';
};

export function sessionCookie(request, token) {
  const parts = [`${SESSION_COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${SESSION_DAYS * 86400}`];
  if (isHttps(request)) parts.push('Secure');
  return parts.join('; ');
}

export function clearCookie(request) {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (isHttps(request)) parts.push('Secure');
  return parts.join('; ');
}

const PUBLIC_COLUMNS = 'id, email, name, shop_name AS "shopName", picture';

export async function createSession(userId) {
  const token = newToken();
  await query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + ($3 || ' days')::interval)", [
    hashToken(token),
    userId,
    String(SESSION_DAYS),
  ]);
  // Expired sessions are cleaned up opportunistically.
  query('DELETE FROM sessions WHERE expires_at < now()').catch(() => {});
  return token;
}

export async function deleteSession(token) {
  if (token) await query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

// -> the signed-in user ({ id, email, name, shopName, picture }) or null.
export async function getUser(request) {
  const token = cookieFromHeader(request.headers.get('cookie'));
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const { rows } = await query(
    `SELECT u.id, u.email, u.name, u.shop_name AS "shopName", u.picture
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)]
  );
  return rows[0] || null;
}

// Route guard: const auth = await requireUser(request); if (auth.response) return auth.response; auth.user.id ...
export async function requireUser(request) {
  try {
    const user = await getUser(request);
    if (user) return { user };
  } catch {
    return { response: Response.json({ error: 'Database not reachable' }, { status: 503 }) };
  }
  return { response: Response.json({ error: 'Not signed in' }, { status: 401 }) };
}

export async function upsertUser({ sub, email, name, picture }) {
  const { rows } = await query(
    `INSERT INTO users (google_sub, email, name, picture) VALUES ($1, $2, $3, $4)
     ON CONFLICT (google_sub) DO UPDATE SET email = EXCLUDED.email, picture = COALESCE(EXCLUDED.picture, users.picture)
     RETURNING ${PUBLIC_COLUMNS}`,
    [sub, email, name || '', picture || null]
  );
  return rows[0];
}

// Checks a Google ID token ("credential" from Google Identity Services) with Google itself.
// -> { sub, email, name, picture } or throws Error('...').
export async function verifyGoogleCredential(credential, clientId) {
  if (!clientId) throw new Error('Google sign-in is not configured');
  if (typeof credential !== 'string' || credential.length < 20 || credential.length > 4096) throw new Error('Invalid credential');
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('Google rejected the sign-in');
  const info = await res.json();
  if (info.aud !== clientId) throw new Error('Token was issued for a different app');
  if (info.iss !== 'accounts.google.com' && info.iss !== 'https://accounts.google.com') throw new Error('Unexpected token issuer');
  if (Number(info.exp) * 1000 < Date.now()) throw new Error('Token expired');
  if (String(info.email_verified) !== 'true') throw new Error('Google email is not verified');
  if (!info.sub || !info.email) throw new Error('Token has no account');
  return { sub: String(info.sub), email: String(info.email).toLowerCase(), name: info.name || '', picture: info.picture || null };
}

// Names are free text typed by the user: trimmed, collapsed and length limited.
export function cleanProfileText(value, max) {
  if (typeof value !== 'string') return null;
  const v = value.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!v || v.length > max) return null;
  return v;
}

// The configured Google client id, or null when it is missing or still the .env.example placeholder.
export function googleClientId() {
  const id = (process.env.GOOGLE_CLIENT_ID || '').trim();
  return /^[\w-]+(\.[\w-]+)*\.apps\.googleusercontent\.com$/.test(id) && !id.startsWith('your-') ? id : null;
}
