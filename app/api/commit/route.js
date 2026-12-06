import { withTransaction } from '@/lib/db.js';
import { titleCase, validateCommitIntent } from '@/lib/parser.js';
import { computeBalance } from '@/lib/balance.js';
import { localizeRows } from '@/lib/names.js';
import { loadCustomerIndex } from '@/lib/customers.js';
import { requireUser } from '@/lib/auth.js';
import { findByKeyOrStem as findByKey, nameKey } from '@/lib/customer-match.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // seconds (Gemini may be called)

// Saves confirmed intents in ONE transaction. Every intent is validated first;
// if any is invalid nothing is written. Returns per-entry results (with the customer's
// new balance) so the UI can acknowledge exactly what was saved.
export async function POST(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const userId = auth.user.id;
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const intents = body?.intents;
  if (!Array.isArray(intents) || intents.length === 0 || intents.length > 20) {
    return Response.json({ error: 'intents must be a non-empty array (max 20)' }, { status: 400 });
  }
  for (let n = 0; n < intents.length; n++) {
    const problem = validateCommitIntent(intents[n]);
    if (problem) {
      return Response.json({ error: `intent ${n + 1}: ${problem}`, saved: 0 }, { status: 400 });
    }
  }
  const rawText = typeof body.rawText === 'string' ? body.rawText.slice(0, 2000) : null;

  try {
    const results = await withTransaction(async (client) => {
      const entries = [];
      // Same person = same customer, whatever the spelling, honorific or script (never a second line).
      const index = await loadCustomerIndex(userId, (sql, params) => client.query(sql, params));
      for (const i of intents) {
        let match = index.find((c) => c.id === findByKey(index, i.customer));
        if (!match) {
          const name = titleCase(i.customer.normalize('NFC'));
          const created = await client.query('INSERT INTO customers (user_id, name) VALUES ($1, $2) RETURNING id, name', [userId, name]);
          match = { id: created.rows[0].id, name: created.rows[0].name, keys: [nameKey(name)] };
          index.push(match);
        }
        const { id, name: stored } = match;
        await client.query(
          'INSERT INTO ledger (customer_id, kind, amount, raw_text) VALUES ($1, $2, $3, $4)',
          [id, i.action, i.amount, rawText]
        );
        // Balance right after THIS entry, so two entries for one customer are acknowledged in order.
        const { rows } = await client.query(
          'SELECT id, kind, amount, reverses_id FROM ledger WHERE customer_id = $1',
          [id]
        );
        entries.push({ customerId: id, customer: stored, action: i.action, amount: i.amount, balance: computeBalance(rows) });
      }
      return entries;
    });
    const shown = await localizeRows(results, typeof body.lang === 'string' ? body.lang : '', { nameKey: 'customer' });
    return Response.json({ ok: true, saved: shown.length, results: shown.map(({ customerId, ...r }) => r) });
  } catch {
    return Response.json({ error: 'Database error, nothing was saved', saved: 0 }, { status: 503 });
  }
}
