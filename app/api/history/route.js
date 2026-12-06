import { query } from '@/lib/db.js';
import { APP_TZ, dayKey } from '@/lib/stats.js';
import { localizeRows } from '@/lib/names.js';
import { requireUser } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // seconds (Gemini may be called)

const COLUMNS = `l.id, l.customer_id AS "customerId", c.name, l.kind, l.amount,
  to_char(l.created_at AT TIME ZONE $1, 'YYYY-MM-DD') AS day,
  to_char(l.created_at AT TIME ZONE $1, 'HH24:MI') AS time,
  EXISTS (SELECT 1 FROM ledger r WHERE r.reverses_id = l.id) AS reversed`;

// GET /api/history?month=YYYY-MM[&customer=<id>]
// Entries of that month (for the calendar) and, when a customer is chosen, that customer's full
// timeline: when each udhaar was given and when each payment came back.
export async function GET(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const userId = auth.user.id;
  const url = new URL(request.url);
  const month = url.searchParams.get('month') || dayKey().slice(0, 7);
  const lang = url.searchParams.get('lang') || '';
  const customerParam = url.searchParams.get('customer');
  const customerId = customerParam ? Number(customerParam) : null;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || (customerId !== null && !Number.isInteger(customerId))) {
    return Response.json({ error: 'Invalid month or customer' }, { status: 400 });
  }
  try {
    const entries = await query(
      `SELECT ${COLUMNS}
         FROM ledger l JOIN customers c ON c.id = l.customer_id
        WHERE c.user_id = $4 AND l.kind <> 'reversal'
          AND to_char(l.created_at AT TIME ZONE $1, 'YYYY-MM') = $2
          AND ($3::int IS NULL OR l.customer_id = $3)
        ORDER BY l.id`,
      [APP_TZ, month, customerId, userId]
    );
    let timeline = [];
    if (customerId !== null) {
      const all = await query(
        `SELECT ${COLUMNS}
           FROM ledger l JOIN customers c ON c.id = l.customer_id
          WHERE c.user_id = $3 AND l.kind <> 'reversal' AND l.customer_id = $2
          ORDER BY l.id DESC`,
        [APP_TZ, customerId, userId]
      );
      timeline = all.rows;
    }
    return Response.json({
      month,
      entries: await localizeRows(entries.rows, lang),
      timeline: await localizeRows(timeline, lang),
    });
  } catch {
    return Response.json({ error: 'Database not reachable', month, entries: [], timeline: [] }, { status: 503 });
  }
}
