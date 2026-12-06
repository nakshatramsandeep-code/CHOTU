'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api.js';
import InstallButton from '../InstallButton.js';

// Who is using the app and which shop the khata belongs to. On the first sign-in (?setup=1) both are required.
export default function Profile() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [name, setName] = useState('');
  const [shopName, setShopName] = useState('');
  const [setup, setSetup] = useState(false);
  const [msg, setMsg] = useState({ text: '', bad: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSetup(new URLSearchParams(window.location.search).get('setup') === '1');
    api('/api/me').then(({ ok, data }) => {
      if (!ok || !data?.user) return;
      setUser(data.user);
      setName(data.user.name || '');
      setShopName(data.user.shopName || '');
    });
  }, []);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMsg({ text: '', bad: false });
    const { ok, data } = await api('/api/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, shopName }),
    });
    setBusy(false);
    if (!ok) {
      setMsg({ text: data?.error || 'Could not save. Please try again.', bad: true });
      return;
    }
    setUser(data.user);
    if (setup) {
      router.replace('/app');
      return;
    }
    setMsg({ text: 'Saved.', bad: false });
  }

  async function signOut() {
    setBusy(true);
    await api('/api/auth/logout', { method: 'POST' });
    router.replace('/');
  }

  const canLeave = Boolean(user?.shopName);

  return (
    <main className="app">
      <header className="hero slim">
        {canLeave ? (
          <Link href="/app" className="back">
            ‹ Back
          </Link>
        ) : (
          <span className="back">&nbsp;</span>
        )}
        <h1>{setup ? 'Set up your shop' : 'Profile'}</h1>
      </header>
      <section className="sheet center-sheet">
        {!user ? (
          <p className="muted">Loading…</p>
        ) : (
          <form onSubmit={save}>
            {setup && <p className="muted">Tell us who you are and the name of your shop. You can change this later.</p>}
            <label className="field">
              <span>Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="name" placeholder="e.g. Ramesh Sharma" />
            </label>
            <label className="field">
              <span>Shop name</span>
              <input value={shopName} onChange={(e) => setShopName(e.target.value)} maxLength={80} required placeholder="e.g. Sharma General Store" />
            </label>
            <label className="field">
              <span>Signed in as</span>
              <input value={user.email} readOnly disabled />
            </label>
            <button className="primary" disabled={busy}>
              {busy ? 'Saving…' : setup ? 'Continue' : 'Save'}
            </button>
            {msg.text && (
              <p className={`status ${msg.bad ? 'danger-text' : 'ok-text'}`} role="status">
                {msg.text}
              </p>
            )}
          </form>
        )}
        {user && !setup && (
          <>
            <InstallButton className="secondary" />
            <button className="secondary" onClick={signOut} disabled={busy}>
              Sign out
            </button>
          </>
        )}
      </section>
    </main>
  );
}
