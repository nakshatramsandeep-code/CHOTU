import { withTransaction } from '@/lib/db.js';
import { computeBalance } from '@/lib/balance.js';
import { localizeNames } from '@/lib/names.js';
import { requireUser } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // seconds (Gemini may be called)

// Appends a reversing entry; ledger rows are never updated or deleted.
// Body { id }: undo that specific entry. Without an id: the most recent entry not yet undone.
// Reversal rows cannot be undone, and an entry can only be undone once.
export async function POST(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const userId = auth.user.id;
  let id = null;
  let lang = '';
  try {
    const body = await request.json();
    if (typeof body?.lang === 'string') lang = body.lang;
    if (body?.id !== undefined && body?.id !== null) id = Number(body.id);
  } catch {
    /* no body: undo the latest entry */
  }
  if (id !== null && (!Number.isInteger(id) || id <= 0)) {
    return Response.json({ ok: false, error: 'id must be a positive integer' }, { status: 400 });
  }

  try {
    const result = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `SELECT l.id, l.customer_id, l.kind, l.amount, c.name,
                EXISTS (SELECT 1 FROM ledger r WHERE r.reverses_id = l.id) AS reversed
           FROM ledger l JOIN customers c ON c.id = l.customer_id
          WHERE c.user_id = $2
            AND (($1::int IS NULL AND l.kind <> 'reversal'
                  AND NOT EXISTS (SELECT 1 FROM ledger r WHERE r.reverses_id = l.id))
                 OR l.id = $1)
          ORDER BY l.id DESC
          LIMIT 1
          FOR UPDATE OF l`,
        [id, userId]
      );
      if (rows.length === 0) return { status: 404, error: id === null ? 'Nothing to undo' : 'Entry not found' };
      const target = rows[0];
      if (target.kind === 'reversal') return { status: 400, error: 'A reversal cannot be undone' };
      if (target.reversed) return { status: 409, error: 'Entry was already undone' };
      await client.query(
        `INSERT INTO ledger (customer_id, kind, amount, raw_text, reverses_id)
         VALUES ($1, 'reversal', $2, $3, $4)`,
        [target.customer_id, target.amount, `undo of entry ${target.id}`, target.id]
      );
      const all = await client.query(
        'SELECT id, kind, amount, reverses_id FROM ledger WHERE customer_id = $1',
        [target.customer_id]
      );
      return {
        undone: {
          id: target.id, customerId: target.customer_id, customer: target.name, kind: target.kind, amount: target.amount,
          balance: computeBalance(all.rows),
        },
      };
    });
    if (result.error) return Response.json({ ok: false, error: result.error }, { status: result.status });
    const { customerId, ...undone } = result.undone;
    const shown = await localizeNames([{ id: customerId, name: undone.customer }], lang);
    return Response.json({ ok: true, undone: { ...undone, customer: shown.get(customerId) ?? undone.customer } });
  } catch (err) {
    // The unique index on reverses_id turns a double-click race into a clean 409.
    if (err?.code === '23505') return Response.json({ ok: false, error: 'Entry was already undone' }, { status: 409 });
    return Response.json({ ok: false, error: 'Database error, nothing was changed' }, { status: 503 });
  }
}
