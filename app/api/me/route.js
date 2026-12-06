import { requireUser, cleanProfileText } from '@/lib/auth.js';
import { query } from '@/lib/db.js';

export const dynamic = 'force-dynamic';

// GET -> the signed-in user's profile. PATCH { name?, shopName? } -> updates it.
export async function GET(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  return Response.json({ user: auth.user });
}

export async function PATCH(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const name = body?.name === undefined ? undefined : cleanProfileText(body.name, 60);
  const shopName = body?.shopName === undefined ? undefined : cleanProfileText(body.shopName, 80);
  if (name === null) return Response.json({ error: 'Name must be 1 to 60 characters' }, { status: 400 });
  if (shopName === null) return Response.json({ error: 'Shop name must be 1 to 80 characters' }, { status: 400 });
  if (name === undefined && shopName === undefined) return Response.json({ error: 'Nothing to update' }, { status: 400 });
  try {
    const { rows } = await query(
      `UPDATE users SET name = COALESCE($2, name), shop_name = COALESCE($3, shop_name) WHERE id = $1
       RETURNING id, email, name, shop_name AS "shopName", picture`,
      [auth.user.id, name ?? null, shopName ?? null]
    );
    return Response.json({ user: rows[0] });
  } catch {
    return Response.json({ error: 'Database not reachable' }, { status: 503 });
  }
}
