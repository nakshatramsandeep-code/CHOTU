import { query } from '@/lib/db.js';
import { balancesByCustomer } from '@/lib/balance.js';
import { APP_TZ, dayKey, periodTotals } from '@/lib/stats.js';
import { localizeNames } from '@/lib/names.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // seconds (Gemini may be called)

// Balance per customer (computed from the ledger; positive = customer owes), overall/month/today
// totals. Entry lists live in /api/transactions and /api/history.
export async function GET(request) {
  const lang = new URL(request.url).searchParams.get('lang') || '';
  try {
    const customers = await query('SELECT id, name FROM customers');
    const ledger = await query(
      `SELECT id, customer_id, kind, amount, reverses_id,
              to_char(created_at AT TIME ZONE $1, 'YYYY-MM-DD') AS day
         FROM ledger`,
      [APP_TZ]
    );
    const shown = await localizeNames(customers.rows, lang);
    const balances = balancesByCustomer(customers.rows, ledger.rows).map((c) => ({ ...c, canonical: c.name, name: shown.get(c.id) ?? c.name }));
    const outstanding = balances.reduce((sum, c) => sum + Math.max(c.balance, 0), 0);
    return Response.json({
      customers: balances,
      today: dayKey(),
      totals: { outstanding, ...periodTotals(ledger.rows, dayKey()) },
    });
  } catch {
    return Response.json({ error: 'Database not reachable', customers: [], totals: null }, { status: 503 });
  }
}
