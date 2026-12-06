import { query } from '@/lib/db.js';
import { APP_TZ } from '@/lib/stats.js';
import { localizeRows } from '@/lib/names.js';
import { requireUser } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // seconds (Gemini may be called)

// GET /api/transactions?before=<id>&limit=<n>
// Every entry, newest first (reversal rows are hidden; undone entries carry reversed: true).
// Keyset pagination: pass the smallest id you already have as `before` to load older entries.
export async function GET(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const userId = auth.user.id;
  const url = new URL(request.url);
  const beforeParam = url.searchParams.get('before');
  const before = beforeParam === null ? null : Number(beforeParam);
  const lang = url.searchParams.get('lang') || '';
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 30), 1), 100);
  if ((before !== null && (!Number.isInteger(before) || before <= 0)) || !Number.isInteger(limit)) {
    return Response.json({ error: 'Invalid before or limit' }, { status: 400 });
  }
  try {
    const { rows } = await query(
      `SELECT l.id, l.customer_id AS "customerId", c.name, l.kind, l.amount,
              to_char(l.created_at AT TIME ZONE $1, 'YYYY-MM-DD') AS day,
              to_char(l.created_at AT TIME ZONE $1, 'HH24:MI') AS time,
              EXISTS (SELECT 1 FROM ledger r WHERE r.reverses_id = l.id) AS reversed
         FROM ledger l JOIN customers c ON c.id = l.customer_id
        WHERE c.user_id = $4 AND l.kind <> 'reversal' AND ($2::int IS NULL OR l.id < $2)
        ORDER BY l.id DESC
        LIMIT $3`,
      [APP_TZ, before, limit + 1, userId]
    );
    return Response.json({ entries: await localizeRows(rows.slice(0, limit), lang), hasMore: rows.length > limit });
  } catch {
    return Response.json({ error: 'Database not reachable', entries: [], hasMore: false }, { status: 503 });
  }
}
