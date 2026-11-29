'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api.js';
import { rupees } from '@/lib/format.js';
import { langInfo, t } from '@/lib/i18n.js';

const pad = (n) => String(n).padStart(2, '0');
// Dates are plain YYYY-MM-DD strings; build them at noon UTC so formatting never shifts the day.
const asDate = (key) => new Date(`${key}T12:00:00Z`);
const monthKey = (year, month) => `${year}-${pad(month + 1)}`;

// Month calendar showing when udhaar was given (orange dot) and when it was paid back (green dot).
// Choosing a customer also lists that customer's full timeline.
export default function Calendar({ lang, customers, initialCustomerId, todayKey, onClose }) {
  const locale = langInfo(lang).speech;
  const [year, setYear] = useState(Number(todayKey.slice(0, 4)));
  const [month, setMonth] = useState(Number(todayKey.slice(5, 7)) - 1);
  const [customerId, setCustomerId] = useState(initialCustomerId ?? '');
  const [entries, setEntries] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [selected, setSelected] = useState(todayKey);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams({ month: monthKey(year, month), lang });
    if (customerId !== '') qs.set('customer', String(customerId));
    api(`/api/history?${qs}`).then(({ ok, data }) => {
      if (cancelled) return;
      setFailed(!ok);
      setEntries(data?.entries || []);
      setTimeline(data?.timeline || []);
    });
    return () => {
      cancelled = true;
    };
  }, [year, month, customerId, lang]);

  const fmt = (key, opts) => asDate(key).toLocaleDateString(locale, { timeZone: 'UTC', ...opts });
  const byDay = useMemo(() => {
    const map = new Map();
    for (const e of entries) {
      if (e.reversed) continue; // undone entries are not shown as events
      if (!map.has(e.day)) map.set(e.day, []);
      map.get(e.day).push(e);
    }
    return map;
  }, [entries]);

  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay(); // 0 = Sunday
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(2023, 0, 1 + i)).toLocaleDateString(locale, { timeZone: 'UTC', weekday: 'narrow' })
  );

  function shiftMonth(delta) {
    const d = new Date(Date.UTC(year, month + delta, 1));
    setYear(d.getUTCFullYear());
    setMonth(d.getUTCMonth());
  }

  const kindLabel = (k) => t(lang, k === 'udhaar' ? 'kUdhaar' : 'kPayment');
  const dayEntries = byDay.get(selected) || [];

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={t(lang, 'calendar')}>
      <div className="sheet-modal">
        <div className="modal-head">
          <h2>{t(lang, 'calendar')}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t(lang, 'close')}>
            ✕
          </button>
        </div>

        <select className="pill-select wide" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
          <option value="">{t(lang, 'allCustomers')}</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <div className="cal-nav">
          <button className="icon-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            ‹
          </button>
          <strong>{fmt(`${monthKey(year, month)}-01`, { month: 'long', year: 'numeric' })}</strong>
          <button className="icon-btn" onClick={() => shiftMonth(1)} aria-label="Next month">
            ›
          </button>
        </div>

        <div className="cal-grid">
          {weekdays.map((w, i) => (
            <span key={i} className="cal-wd">
              {w}
            </span>
          ))}
          {cells.map((d, i) => {
            if (d === null) return <span key={`b${i}`} />;
            const key = `${monthKey(year, month)}-${pad(d)}`;
            const list = byDay.get(key) || [];
            const gave = list.some((e) => e.kind === 'udhaar');
            const got = list.some((e) => e.kind === 'payment');
            return (
              <button
                key={key}
                className={`cal-day ${key === selected ? 'sel' : ''} ${key === todayKey ? 'today' : ''}`}
                onClick={() => setSelected(key)}
              >
                <span>{d}</span>
                <span className="dots">
                  {gave && <i className="dot give" />}
                  {got && <i className="dot get" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="legend">
          <span>
            <i className="dot give" /> {t(lang, 'kUdhaar')}
          </span>
          <span>
            <i className="dot get" /> {t(lang, 'kPayment')}
          </span>
        </div>

        <h3 className="day-title">{fmt(selected, { day: 'numeric', month: 'long', year: 'numeric' })}</h3>
        {failed && <p className="note warn dark">{t(lang, 'dbDown')}</p>}
        {dayEntries.length === 0 ? (
          <p className="muted">{t(lang, 'noEntries')}</p>
        ) : (
          <ul className="entry-list">
            {dayEntries.map((e) => (
              <li key={e.id}>
                <span className={`chip ${e.kind === 'udhaar' ? 'give' : 'get'}`}>{kindLabel(e.kind)}</span>
                <span className="grow">
                  {e.name} <small className="muted">{e.time}</small>
                </span>
                <strong className={e.kind === 'udhaar' ? 'owes' : 'advance'}>{rupees(e.amount)}</strong>
              </li>
            ))}
          </ul>
        )}

        {customerId !== '' && (
          <>
            <h3 className="day-title">{customers.find((c) => String(c.id) === String(customerId))?.name}</h3>
            {timeline.length === 0 ? (
              <p className="muted">{t(lang, 'noEntries')}</p>
            ) : (
              <ul className="entry-list">
                {timeline.map((e) => (
                  <li key={e.id} className={e.reversed ? 'struck' : ''}>
                    <span className={`chip ${e.kind === 'udhaar' ? 'give' : 'get'}`}>{kindLabel(e.kind)}</span>
                    <span className="grow">{fmt(e.day, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    <strong className={e.kind === 'udhaar' ? 'owes' : 'advance'}>{rupees(e.amount)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
