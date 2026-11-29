// Deciding whether a spoken name is an EXISTING customer. A second "Sharma" line for the same person
// (different spelling, honorific or script) would split one balance in two, so matching is strict about
// never creating a duplicate when the name is recognisable.
import { NATIVE_HONORIFICS } from './lexicon.js';

const HONORIFICS = new Set([
  'ji', 'jee', 'bhai', 'bhaiya', 'bhaiyya', 'didi', 'sahab', 'saab', 'sahib', 'garu', 'gaaru', 'tai', 'anna', 'dada',
  'sir', 'mr', 'mrs', 'shri', 'shree', 'smt',
  ...NATIVE_HONORIFICS.map((h) => h.toLowerCase()),
]);

// Comparison key: Unicode-normalised (so look-alike encodings of the same Devanagari/Telugu/... name are
// equal), lower-cased, punctuation removed, honorifics dropped.
export function nameKey(name) {
  return String(name ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[.,!?'"“”‘’()]/g, ' ')
    .split(/\s+/)
    .filter((token) => token && !HONORIFICS.has(token))
    .join(' ');
}

// customers: [{ id, keys: string[] }] where keys are nameKey()s of the stored name, its per-language
// forms and its known aliases. Returns the customer id, or null when nothing matches.
export function findByKey(customers, name) {
  const key = nameKey(name);
  if (!key) return null;
  const hit = customers.find((c) => c.keys.includes(key));
  return hit ? hit.id : null;
}
