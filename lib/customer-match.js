// Deciding whether a spoken name is an EXISTING customer. A second "Sharma" line for the same person
// (different spelling, honorific or script) would split one balance in two, so matching is strict about
// never creating a duplicate when the name is recognisable.
import { NATIVE_HONORIFICS } from './lexicon.js';
import { soundKey, scriptOf } from './translit.js';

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

// Case endings that can be glued to a name in Marathi, Telugu, Gujarati, Bengali... ("रामला" = to Ram). They
// are removed only to find an EXISTING customer, never to rename one ("सुशीला" matches as it is first).
const CASE_SUFFIXES = ['च्या', 'चे', 'ची', 'चा', 'चं', 'ला', 'ना', 'रा', 'नै', 'ने', 'कडून', 'కు', 'ను', 'ને', 'નો', 'ની', 'નું', 'ે', 'க்கு', 'ിന്', 'യുടെ', 'ের', 'কে', 'ଙ୍କୁ', 'ଙ୍କ'];
export function findByKeyOrStem(customers, name) {
  const direct = findByKey(customers, name);
  if (direct !== null) return direct;
  const key = nameKey(name);
  for (const suffix of CASE_SUFFIXES) {
    if (key.endsWith(suffix) && [...key].length - [...suffix].length >= 2) {
      const hit = customers.find((c) => c.keys.includes(key.slice(0, key.length - suffix.length)));
      if (hit) return hit.id;
    }
  }
  return findBySound(customers, name);
}

// Same name in another script ("श्याम" vs "Shyam"): compared by a rough sound key, only across Indic <-> Latin, and
// only when exactly ONE customer fits (two people who sound alike are never merged).
export function findBySound(customers, name) {
  const spokenName = nameKey(name);
  const spoken = scriptOf(spokenName);
  const key = soundKey(spokenName);
  if (!key || key.replace(/\s/g, '').length < 2 || spoken === 'other') return null;
  const hits = new Set();
  for (const c of customers) {
    for (const k of c.keys) {
      const other = scriptOf(k);
      if (other !== 'other' && other !== spoken && soundKey(k) === key) hits.add(c.id);
    }
  }
  return hits.size === 1 ? [...hits][0] : null;
}
