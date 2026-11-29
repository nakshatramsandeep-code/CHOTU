// Optional shared-password gate (HTTP Basic auth) for deployments that are reachable from the internet.
// Edge-safe: no Node-only imports, because middleware.js runs on the edge runtime.
//
//   APP_PASSWORD unset            -> the app is open (the default; fine on localhost)
//   APP_PASSWORD set              -> every page and API call needs that password (any user name)
//   REQUIRE_PASSWORD=1, no password -> everything is blocked until a password is set (fail closed)

// Compares two strings without stopping at the first difference.
export function safeEqual(a, b) {
  const x = new TextEncoder().encode(String(a));
  const y = new TextEncoder().encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

// -> the password from an "Authorization: Basic ..." header, or null.
export function passwordFromHeader(header) {
  if (!header || !/^Basic /i.test(header)) return null;
  try {
    const bytes = Uint8Array.from(atob(header.slice(6).trim()), (c) => c.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes); // "user:password"
    const colon = decoded.indexOf(':');
    return colon === -1 ? null : decoded.slice(colon + 1);
  } catch {
    return null;
  }
}

// -> 'open' | 'allowed' | 'denied' | 'locked'
export function accessDecision({ password, requirePassword }, authorizationHeader) {
  const expected = (password || '').trim();
  if (!expected) return requirePassword ? 'locked' : 'open';
  const given = passwordFromHeader(authorizationHeader);
  return given !== null && safeEqual(given, expected) ? 'allowed' : 'denied';
}
