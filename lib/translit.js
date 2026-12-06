// Offline sound-alike key for names, so "श्याम", "శ్యామ్" and "Shyam" are recognised as the same person without
// Gemini. Indic scripts share one layout (the blocks 0900-0D7F line up letter by letter), so every script is mapped
// through the Devanagari table. The result is a rough consonant/vowel skeleton, only ever compared ACROSS scripts.

const IND_START = 0x0900;
const IND_END = 0x0d7f;
const BLOCK = 0x80;

const VOWELS = { 0x05: 'a', 0x06: 'a', 0x07: 'i', 0x08: 'i', 0x09: 'u', 0x0a: 'u', 0x0b: 'ri', 0x0f: 'e', 0x10: 'ai', 0x13: 'o', 0x14: 'au', 0x11: 'o', 0x0d: 'e', 0x0e: 'e', 0x12: 'o' };
const MATRAS = { 0x3e: 'a', 0x3f: 'i', 0x40: 'i', 0x41: 'u', 0x42: 'u', 0x43: 'ri', 0x47: 'e', 0x48: 'ai', 0x4b: 'o', 0x4c: 'au', 0x49: 'o', 0x45: 'e', 0x46: 'e', 0x4a: 'o' };
const CONSONANTS = {
  0x15: 'k', 0x16: 'kh', 0x17: 'g', 0x18: 'gh', 0x19: 'n', 0x1a: 'ch', 0x1b: 'chh', 0x1c: 'j', 0x1d: 'jh', 0x1e: 'n',
  0x1f: 't', 0x20: 'th', 0x21: 'd', 0x22: 'dh', 0x23: 'n', 0x24: 't', 0x25: 'th', 0x26: 'd', 0x27: 'dh', 0x28: 'n', 0x29: 'n',
  0x2a: 'p', 0x2b: 'ph', 0x2c: 'b', 0x2d: 'bh', 0x2e: 'm', 0x2f: 'y', 0x30: 'r', 0x31: 'r', 0x32: 'l', 0x33: 'l', 0x34: 'l',
  0x35: 'v', 0x36: 'sh', 0x37: 'sh', 0x38: 's', 0x39: 'h',
};
const VIRAMA = 0x4d;

export const hasIndic = (s) => /[ऀ-ൿ]/.test(s);
const isPlainLatin = (s) => /^[a-z0-9\s]+$/i.test(s.normalize('NFD').replace(/\p{M}/gu, ''));

// Indic text -> rough Latin letters.
function toLatin(text) {
  const out = [];
  const chars = [...text.normalize('NFC')];
  for (let n = 0; n < chars.length; n++) {
    const cp = chars[n].codePointAt(0);
    if (cp < IND_START || cp > IND_END) {
      out.push(/[\p{L}\d]/u.test(chars[n]) ? chars[n] : ' ');
      continue;
    }
    const idx = (cp - IND_START) % BLOCK;
    if (CONSONANTS[idx]) {
      out.push(CONSONANTS[idx]);
      const next = chars[n + 1]?.codePointAt(0);
      const nextIdx = next === undefined ? -1 : (next - IND_START) % BLOCK;
      const hasSign = next !== undefined && next >= IND_START && next <= IND_END && (MATRAS[nextIdx] || nextIdx === VIRAMA);
      // Inherent "a": kept inside a word ("kamal"), dropped at its end ("ram").
      const atEnd = next === undefined || !(next >= IND_START && next <= IND_END && (CONSONANTS[nextIdx] || VOWELS[nextIdx] || MATRAS[nextIdx] || nextIdx === VIRAMA || nextIdx === 0x02 || nextIdx === 0x01 || nextIdx === 0x3c));
      if (!hasSign && !atEnd) out.push('a');
    } else if (VOWELS[idx]) out.push(VOWELS[idx]);
    else if (MATRAS[idx]) out.push(MATRAS[idx]);
    else if (idx === 0x02) out.push('n'); // anusvara
    else if (idx === 0x01 || idx === 0x03 || idx === VIRAMA || idx === 0x3c) continue; // chandrabindu, visarga, virama, nukta
    else out.push(' ');
  }
  return out.join('');
}

// Latin spelling variants collapse to one skeleton ("Shyam"/"Syam", "Vijay"/"Wijay", "Geeta"/"Gita").
function skeleton(latin) {
  return latin
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/(ph)/g, 'f').replace(/(kh|gh|bh|dh|th|jh|chh|ch|sh)/g, (m) => ({ kh: 'k', gh: 'g', bh: 'b', dh: 'd', th: 't', jh: 'j', chh: 'c', ch: 'c', sh: 's' })[m])
    .replace(/w/g, 'v').replace(/z/g, 'j').replace(/q/g, 'k').replace(/x/g, 'ks')
    .replace(/ee/g, 'i').replace(/oo/g, 'u')
    .replace(/(.)\1+/g, '$1')
    .replace(/y(?=\s|$)/g, 'i')
    .replace(/h/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// -> skeleton string, or '' when the name has no usable letters.
export function soundKey(name) {
  const s = String(name ?? '');
  return skeleton(hasIndic(s) ? toLatin(s) : s);
}

// Is this a name in an Indic script vs plain Latin (the only pair we compare by sound)?
export const scriptOf = (s) => (hasIndic(s) ? 'indic' : isPlainLatin(s) ? 'latin' : 'other');

// Very permissive consonant skeleton ("Ganesh" = "கணேஷ்" = "गणेश"): used only to check that a name returned by
// Gemini was really said, never to decide who somebody is.
const looseKey = (s) =>
  soundKey(s)
    .replace(/[aeiou\s]/g, '')
    .replace(/g/g, 'k').replace(/d/g, 't').replace(/b/g, 'p').replace(/j/g, 'c').replace(/(.)\1+/g, '$1');

// Does `name` (or any of `alsoKnownAs`) occur as a word - or two glued words - in `text`? Fails open for scripts
// we cannot compare (Urdu) so a real name is never rejected there.
export function nameAppearsInText(names, text) {
  const spoken = String(text ?? '');
  if (/[؀-ۿ]/.test(spoken)) return true; // Arabic script (Urdu)
  const keys = names.map(looseKey).filter(Boolean);
  if (keys.length === 0) return true;
  const words = spoken.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).map(looseKey).filter(Boolean);
  // One word may carry a short ending ("रामला" = to Ram); two glued words must match exactly ("Shyam Lal" = "shyamlal").
  const single = (k) => words.some((w) => w === k || (k.length >= 2 && w.startsWith(k) && w.length - k.length <= 3));
  const glued = (k) => words.some((w, i) => i + 1 < words.length && w + words[i + 1] === k);
  return keys.some((k) => single(k) || glued(k));
}
