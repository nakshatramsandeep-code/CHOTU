// A compact, read-only picture of the ledger. It is the ONLY data Gemini sees when answering a
// question, and every number in it is computed here, so the model never has to do arithmetic.
import { computeBalance } from './balance.js';
import { liveEntries, periodTotals } from './stats.js';

// customers: [{ id, name }] (name = display name), rows: ledger rows with day (YYYY-MM-DD) and time (HH:MM).
export function buildSnapshot(customers, rows, today, { recentLimit = 60 } = {}) {
  const live = liveEntries(rows);
  const byCustomer = new Map();
  for (const r of rows) {
    if (!byCustomer.has(r.customer_id)) byCustomer.set(r.customer_id, []);
    byCustomer.get(r.customer_id).push(r);
  }
  const people = customers.map((c) => {
    const own = byCustomer.get(c.id) || [];
    const mine = liveEntries(own);
    const last = (kind) => {
      const e = mine.filter((r) => r.kind === kind).sort((a, b) => b.id - a.id)[0];
      return e ? { date: e.day, amount: e.amount } : null;
    };
    const sum = (kind) => mine.filter((r) => r.kind === kind).reduce((s, r) => s + r.amount, 0);
    return {
      name: c.name,
      balance: computeBalance(own), // positive = owes the shopkeeper, negative = paid in advance
      totalGiven: sum('udhaar'),
      totalReceived: sum('payment'),
      lastUdhaar: last('udhaar'),
      lastPayment: last('payment'),
    };
  });
  const names = new Map(customers.map((c) => [c.id, c.name]));
  const recent = live
    .sort((a, b) => b.id - a.id)
    .slice(0, recentLimit)
    .map((r) => ({ date: r.day, time: r.time, customer: names.get(r.customer_id), kind: r.kind === 'udhaar' ? 'credit given' : 'payment received', amount: r.amount }));
  const outstanding = people.reduce((s, p) => s + Math.max(p.balance, 0), 0);
  const sorted = people.sort((x, y) => y.balance - x.balance);
  const owing = sorted.filter((p) => p.balance > 0);
  return {
    today,
    // Pre-computed answers to the most common questions, so the model only has to read them out.
    summary: {
      customersOwing: owing.length,
      highestDue: owing[0] ? { name: owing[0].name, balance: owing[0].balance } : null,
    },
    customers: sorted,
    totals: { outstanding, ...periodTotals(rows, today) },
    recentEntries: recent,
  };
}
