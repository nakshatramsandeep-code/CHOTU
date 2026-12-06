// Tiny fetch wrappers used by the page. Always resolve to { ok, data } (data is null for non-JSON bodies).

export async function api(path, options) {
  let res;
  try {
    res = await fetch(path, { signal: AbortSignal.timeout(30000), ...options });
  } catch {
    return { ok: false, data: null }; // network error or timeout
  }
  // The session ended (or was never there): back to the login page.
  if (res.status === 401 && typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    window.location.assign('/login');
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON error body */
  }
  return { ok: res.ok, data };
}

export const post = (path, body) =>
  api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
