// Server-side customer lookup: one index (stored name + per-language forms + learned aliases) used by
// both /api/parse and /api/commit so the same person always lands on the same customer.
import { query } from './db.js';
import { findByKeyOrStem as findByKey, nameKey } from './customer-match.js';
import { geminiKeySet, matchCustomers } from './gemini.js';

// Every query is limited to ONE user's customers: one shopkeeper never matches another's customer.
const KEY_SQL = {
  customers: 'SELECT id, name FROM customers WHERE user_id = $1 ORDER BY id',
  forms: 'SELECT n.customer_id, n.name FROM customer_names n JOIN customers c ON c.id = n.customer_id WHERE c.user_id = $1',
  aliases: 'SELECT a.customer_id, a.alias_key FROM customer_aliases a JOIN customers c ON c.id = a.customer_id WHERE c.user_id = $1',
};

// run = a function (sql, params) => Promise<{rows}>; defaults to the pool, or pass client.query inside a transaction.
export async function loadCustomerIndex(userId, run = (sql, params) => query(sql, params)) {
  const [customers, forms, aliases] = await Promise.all([
    run(KEY_SQL.customers, [userId]),
    run(KEY_SQL.forms, [userId]),
    run(KEY_SQL.aliases, [userId]),
  ]);
  const byId = new Map(customers.rows.map((c) => [c.id, { id: c.id, name: c.name, keys: new Set([nameKey(c.name)]) }]));
  for (const f of forms.rows) byId.get(f.customer_id)?.keys.add(nameKey(f.name));
  for (const a of aliases.rows) byId.get(a.customer_id)?.keys.add(a.alias_key);
  return [...byId.values()].map((c) => ({ ...c, keys: [...c.keys].filter(Boolean) }));
}

async function rememberAlias(customerId, name) {
  const key = nameKey(name);
  if (!key) return;
  await query('INSERT INTO customer_aliases (alias_key, customer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [key, customerId]);
}

// Points every intent at the stored (canonical) customer name when it is an existing customer.
//  1. Gemini may already have named the customer by id.
//  2. Otherwise the spoken name is matched by key (spelling, case, honorifics, known forms and aliases).
//  3. Anything still unmatched is checked once by Gemini ("is this the same person as one of these?"),
//     and a positive answer is remembered as an alias so the next time it matches without Gemini.
// `shown` (optional) maps customer id -> the name as shown to the user, to help Gemini.
export async function canonicalizeIntents(intents, index, shown = new Map()) {
  const byId = new Map(index.map((c) => [c.id, c]));
  const needsName = (i) => ['udhaar', 'payment', 'balance'].includes(i.action);
  const unmatched = new Set();

  const out = intents.map((raw) => {
    const { customerId, ...i } = raw;
    if (!needsName(i)) return i;
    const byGivenId = Number.isInteger(customerId) ? byId.get(customerId) : null;
    if (byGivenId) return { ...i, customer: byGivenId.name };
    if (!i.customer) return { ...i, action: 'unknown', amount: null };
    const id = findByKey(index, i.customer);
    if (id !== null) return { ...i, customer: byId.get(id).name };
    unmatched.add(i.customer);
    return i;
  });

  if (unmatched.size && index.length && geminiKeySet()) {
    try {
      const names = [...unmatched];
      const ids = await matchCustomers(names, index.map((c) => ({ id: c.id, name: c.name, shown: shown.get(c.id) || c.name })));
      const resolved = new Map();
      names.forEach((n, k) => {
        if (ids[k] !== null && byId.has(ids[k])) resolved.set(n, byId.get(ids[k]));
      });
      for (const [spoken, customer] of resolved) await rememberAlias(customer.id, spoken);
      return out.map((i) => (needsName(i) && resolved.has(i.customer) ? { ...i, customer: resolved.get(i.customer).name } : i));
    } catch {
      /* keep the names as spoken; the commit step still matches by key */
    }
  }
  return out;
}
