import pg from 'pg';

const { Pool } = pg;
const g = globalThis;
const FALLBACK_URL = 'postgres://chotu:chotu@localhost:5432/chotu';

function getPool() {
  if (!g.__chotuPool) {
    g.__chotuPool = new Pool({
      connectionString: process.env.DATABASE_URL || FALLBACK_URL,
      // Serverless hosts run many instances: keep each one small and let idle connections go.
      max: process.env.VERCEL ? 3 : 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000, // a sleeping hosted database can take a moment to wake up
    });
    // An idle client dropping must not crash the server.
    g.__chotuPool.on('error', () => {});
  }
  return g.__chotuPool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  google_sub TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  shop_name TEXT NOT NULL DEFAULT '',
  picture TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS ledger (
  id SERIAL PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES customers(id),
  kind TEXT NOT NULL CHECK (kind IN ('udhaar', 'payment', 'reversal')),
  amount INT NOT NULL CHECK (amount > 0),
  raw_text TEXT,
  reverses_id INT NULL REFERENCES ledger(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS customer_names (
  customer_id INT NOT NULL REFERENCES customers(id),
  lang TEXT NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (customer_id, lang)
);
CREATE TABLE IF NOT EXISTS customer_aliases (
  alias_key TEXT PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES customers(id)
);
-- Multi-user: every customer belongs to one user. Rows from before accounts existed keep user_id NULL and are
-- not shown to anyone (a fresh start for every account; nothing is deleted).
ALTER TABLE customers ADD COLUMN IF NOT EXISTS user_id INT REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE customers DROP CONSTRAINT IF EXISTS customers_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS customers_user_name ON customers (user_id, name);
CREATE INDEX IF NOT EXISTS customers_user ON customers (user_id);
ALTER TABLE customer_aliases DROP CONSTRAINT IF EXISTS customer_aliases_pkey;
CREATE UNIQUE INDEX IF NOT EXISTS customer_aliases_customer_key ON customer_aliases (customer_id, alias_key);
CREATE UNIQUE INDEX IF NOT EXISTS ledger_reverses_once
  ON ledger (reverses_id) WHERE reverses_id IS NOT NULL;
`;

async function runInit() {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    // Serialise concurrent first-time inits.
    await client.query('SELECT pg_advisory_xact_lock(727001)');
    await client.query(SCHEMA);
    // No demo data: customers are created dynamically the first time they appear in an entry.
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Idempotent: creates the tables on first use. There is no demo data.
function initDb() {
  if (!g.__chotuInit) {
    g.__chotuInit = runInit().catch((err) => {
      g.__chotuInit = null; // allow retry on the next request
      throw err;
    });
  }
  return g.__chotuInit;
}

export async function query(text, params) {
  await initDb();
  return getPool().query(text, params);
}

export async function withTransaction(fn) {
  await initDb();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
