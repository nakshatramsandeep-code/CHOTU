'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// Sign in with Google (or the test-only email login when the server enables it). Everyone gets their own khata.
export default function Login() {
  const router = useRouter();
  const buttonRef = useRef(null);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await (await fetch('/api/auth/session')).json();
        if (session.signedIn && !cancelled) return router.replace('/app'); // already signed in
        const res = await fetch('/api/auth/config');
        if (!cancelled) setConfig(await res.json());
      } catch {
        if (!cancelled) setError('Could not reach the server. Check your internet and try again.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function finish(res) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Sign-in failed. Please try again.');
      setBusy(false);
      return;
    }
    router.replace('/app');
  }

  // Google's own button (Google Identity Services); it hands us a signed ID token that the server verifies.
  useEffect(() => {
    if (!config?.googleClientId) return undefined;
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      if (!window.google || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: config.googleClientId,
        callback: async ({ credential }) => {
          setBusy(true);
          setError('');
          try {
            await finish(
              await fetch('/api/auth/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ credential }) })
            );
          } catch {
            setError('Could not reach the server. Try again.');
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(buttonRef.current, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width: 280 });
    };
    script.onerror = () => setError('Google sign-in could not load. Check your internet connection.');
    document.head.appendChild(script);
    return () => script.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  async function devLogin(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await finish(await fetch('/api/auth/dev', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }));
    } catch {
      setError('Could not reach the server. Try again.');
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <header className="hero slim">
        <Link href="/" className="back">
          ‹ Home
        </Link>
        <h1>Sign in</h1>
      </header>
      <section className="sheet center-sheet">
        <h2 className="login-title">Welcome to Chotu Khata</h2>
        <p className="muted">Sign in to keep your own khata. Every shop has its own private ledger.</p>

        {!config && !error && <p className="muted login-gap">Loading…</p>}

        {config?.googleClientId && (
          <div className="login-gap google-slot">
            <div ref={buttonRef} />
            {busy && <p className="muted">Signing you in…</p>}
          </div>
        )}

        {config && !config.googleClientId && !config.devLogin && (
          <p className="note warn login-gap">Sign-in is not set up on this server yet (GOOGLE_CLIENT_ID is missing).</p>
        )}

        {config?.devLogin && (
          <form onSubmit={devLogin} className="login-gap">
            <p className="note warn">Test login is ON (AUTH_DEV_LOGIN=1). Never enable it on a public site.</p>
            <label className="field">
              <span>Email (test account)</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="shop@example.com" autoComplete="email" />
            </label>
            <button className="primary" disabled={busy}>
              {busy ? 'Signing in…' : 'Continue (test)'}
            </button>
          </form>
        )}

        {error && (
          <p className="status danger-text" role="alert">
            {error}
          </p>
        )}
        <p className="muted login-fine">We only use your Google name, email and photo to create your account. We never post anything.</p>
      </section>
    </main>
  );
}
