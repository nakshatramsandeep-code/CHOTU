import { query } from '@/lib/db.js';
import { balancesByCustomer } from '@/lib/balance.js';
import { APP_TZ, dayKey, periodTotals } from '@/lib/stats.js';
import { localizeNames } from '@/lib/names.js';
import { requireUser } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // seconds (Gemini may be called)

// Balance per customer (computed from the ledger; positive = customer owes), overall/month/today
// totals. Entry lists live in /api/transactions and /api/history.
export async function GET(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const userId = auth.user.id;
  const lang = new URL(request.url).searchParams.get('lang') || '';
  try {
    const customers = await query('SELECT id, name FROM customers WHERE user_id = $1', [userId]);
    const ledger = await query(
      `SELECT l.id, l.customer_id, l.kind, l.amount, l.reverses_id,
              to_char(l.created_at AT TIME ZONE $1, 'YYYY-MM-DD') AS day
         FROM ledger l JOIN customers c ON c.id = l.customer_id
        WHERE c.user_id = $2`,
      [APP_TZ, userId]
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
