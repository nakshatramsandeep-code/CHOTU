'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, post } from '@/lib/api.js';
import { rupees } from '@/lib/format.js';
import { DEFAULT_LANG, LANGS, langInfo, t, undoMessage } from '@/lib/i18n.js';
import { speak } from '@/lib/speech.js';

// All transactions, newest first, grouped by day. Each live entry has its own Undo button.
export default function Transactions() {
  const [lang, setLang] = useState(DEFAULT_LANG);
  const [entries, setEntries] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async (before) => {
    setLoading(true);
    const qs = new URLSearchParams({ limit: '30', lang });
    if (before) qs.set('before', String(before));
    const { ok, data } = await api(`/api/transactions?${qs}`);
    setFailed(!ok);
    setEntries((prev) => (before ? [...prev, ...(data?.entries || [])] : data?.entries || []));
    setHasMore(Boolean(data?.hasMore));
    setLoading(false);
  }, [lang]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('chotu-lang');
      if (saved && LANGS.some((l) => l.code === saved)) setLang(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);

  // Reload when the language is known/changes: names are shown in that language.
  useEffect(() => {
    load();
  }, [load]);

  async function undo(entry) {
    if (busyId !== null) return;
    setBusyId(entry.id);
    const { ok, data } = await post('/api/undo', { id: entry.id, lang });
    setBusyId(null);
    if (ok && data?.undone) {
      setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, reversed: true } : e)));
      const msg = undoMessage(lang, data.undone);
      setStatus(msg);
      speak(msg, langInfo(lang).speech);
    } else if (data?.error === 'Entry was already undone') {
      setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, reversed: true } : e)));
      setStatus(t(lang, 'kReversal'));
    } else {
      setStatus(t(lang, 'saveFail'));
    }
  }

  const locale = langInfo(lang).speech;
  const dayLabel = (day) =>
    new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  const groups = [];
  for (const e of entries) {
    const last = groups[groups.length - 1];
    if (last && last.day === e.day) last.items.push(e);
    else groups.push({ day: e.day, items: [e] });
  }

  return (
    <main className="app" dir={lang === 'ur' ? 'rtl' : 'ltr'}>
      <header className="hero slim">
        <Link href="/app" className="back">
          ‹ {t(lang, 'back')}
        </Link>
        <h1>{t(lang, 'allTx')}</h1>
      </header>
      <section className="sheet">
        {status && (
          <p className="status" role="status">
            {status}
          </p>
        )}
        {failed && <p className="note warn dark">{t(lang, 'dbDown')}</p>}
        {!loading && !failed && entries.length === 0 && <p className="muted">{t(lang, 'empty')}</p>}
        {groups.map((g) => (
          <div key={g.day}>
            <h3 className="day-title">{dayLabel(g.day)}</h3>
            <ul className="entry-list">
              {g.items.map((e) => (
                <li key={e.id} className={e.reversed ? 'struck' : ''}>
                  <span className={`chip ${e.kind === 'udhaar' ? 'give' : 'get'}`}>
                    {t(lang, e.kind === 'udhaar' ? 'kUdhaar' : 'kPayment')}
                  </span>
                  <span className="grow">
                    {e.name} <small className="muted">{e.time}</small>
                  </span>
                  <strong className={e.kind === 'udhaar' ? 'owes' : 'advance'}>{rupees(e.amount)}</strong>
                  {e.reversed ? (
                    <span className="chip off">{t(lang, 'kReversal')}</span>
                  ) : (
                    <button className="undo-btn" onClick={() => undo(e)} disabled={busyId !== null}>
                      {t(lang, 'undoBtn')}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {hasMore && (
          <button className="more-btn" onClick={() => load(entries[entries.length - 1].id)} disabled={loading}>
            …
          </button>
        )}
      </section>
    </main>
  );
}
