// Period totals ("credit given" / "paid back") for the dashboard. Pure functions, covered by tests.
// Entries that were undone (reversed) and the reversal rows themselves are left out of every total.

export const APP_TZ = process.env.APP_TZ || 'Asia/Kolkata';

// YYYY-MM-DD for a moment in the shop's time zone.
export function dayKey(date = new Date(), timeZone = APP_TZ) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function liveEntries(rows) {
  const reversed = new Set(rows.filter((r) => r.kind === 'reversal').map((r) => r.reverses_id));
  return rows.filter((r) => r.kind !== 'reversal' && !reversed.has(r.id));
}

// rows: [{ id, kind, amount, reverses_id, day: 'YYYY-MM-DD' }]
export function periodTotals(rows, today) {
  const month = today.slice(0, 7);
  const zero = () => ({ given: 0, received: 0 });
  const totals = { today: zero(), month: zero(), all: zero() };
  for (const r of liveEntries(rows)) {
    const field = r.kind === 'udhaar' ? 'given' : 'received';
    totals.all[field] += r.amount;
    if (r.day.startsWith(month)) totals.month[field] += r.amount;
    if (r.day === today) totals.today[field] += r.amount;
  }
  return totals;
}
