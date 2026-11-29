// Server-side: reads the ledger and builds the read-only snapshot used to answer questions.
import { query } from './db.js';
import { APP_TZ, dayKey } from './stats.js';
import { localizeNames } from './names.js';
import { buildSnapshot } from './snapshot.js';

// -> { snapshot, customers }. Names inside the snapshot are shown in the language `lang`.
export async function loadLedger(lang) {
  const [customersResult, ledgerResult] = await Promise.all([
    query('SELECT id, name FROM customers ORDER BY id'),
    query(
      `SELECT id, customer_id, kind, amount, reverses_id,
              to_char(created_at AT TIME ZONE $1, 'YYYY-MM-DD') AS day,
              to_char(created_at AT TIME ZONE $1, 'HH24:MI') AS time
         FROM ledger`,
      [APP_TZ]
    ),
  ]);
  const customers = customersResult.rows;
  const shown = await localizeNames(customers, lang);
  const snapshot = buildSnapshot(
    customers.map((c) => ({ id: c.id, name: shown.get(c.id) ?? c.name })),
    ledgerResult.rows,
    dayKey()
  );
  return {
    snapshot,
    // existing customers: id, stored name, and the name as shown to this user (helps matching)
    customers: customers.map((c) => ({ id: c.id, name: c.name, shown: shown.get(c.id) ?? c.name })),
  };
}
