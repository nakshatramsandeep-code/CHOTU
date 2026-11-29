// Shows customer names in the script of the user's language ("Sharma" -> "शर्मा" / "శర్మ").
// The stored customers.name stays the canonical spelling; per-language forms are produced once by
// Gemini and cached in customer_names. Without a key (or if Gemini fails) the canonical name is shown.
import { query } from './db.js';
import { LANGS } from './i18n.js';
import { geminiKeySet, transliterateNames } from './gemini.js';

export const isLang = (code) => LANGS.some((l) => l.code === code);

// items: [{ id, name }]. Returns Map(id -> display name).
export async function localizeNames(items, lang) {
  const out = new Map(items.map((i) => [i.id, i.name]));
  if (items.length === 0 || !isLang(lang) || !geminiKeySet()) return out;
  try {
    const ids = [...out.keys()];
    const cached = await query('SELECT customer_id, name FROM customer_names WHERE lang = $1 AND customer_id = ANY($2::int[])', [lang, ids]);
    const have = new Map(cached.rows.map((r) => [r.customer_id, r.name]));
    const missing = items.filter((i) => !have.has(i.id));
    for (let start = 0; start < missing.length; start += 100) {
      const chunk = missing.slice(start, start + 100);
      const forms = await transliterateNames(chunk.map((c) => c.name), lang);
      for (let k = 0; k < chunk.length; k++) {
        await query(
          'INSERT INTO customer_names (customer_id, lang, name) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
          [chunk[k].id, lang, forms[k]]
        );
        have.set(chunk[k].id, forms[k]);
      }
    }
    for (const [id, name] of have) out.set(id, name);
  } catch {
    /* keep canonical names */
  }
  return out;
}

// Convenience for result rows: replaces row[nameKey] with the localized name (idKey holds the customer id).
export async function localizeRows(rows, lang, { idKey = 'customerId', nameKey = 'name' } = {}) {
  const unique = new Map(rows.map((r) => [r[idKey], r[nameKey]]));
  const names = await localizeNames([...unique].map(([id, name]) => ({ id, name })), lang);
  return rows.map((r) => ({ ...r, [nameKey]: names.get(r[idKey]) ?? r[nameKey] }));
}
