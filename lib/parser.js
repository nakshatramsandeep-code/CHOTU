// Rule-based Hindi/Hinglish/English parser for udhaar / payment / balance utterances.
// Pure functions only: no database, no network. Covered by tests/parser.test.js.

import { NUMBER_TOKENS, ENGLISH_NUMBERS } from './numbers.js';
import {
  NATIVE_HONORIFICS, NATIVE_UDHAAR, NATIVE_PAYMENT_STRONG, NATIVE_PAYMENT_WEAK,
  NATIVE_BALANCE, NATIVE_WRITE_RE, NATIVE_CONJ, NATIVE_PARTICLES, NOT_A_NAME, normalizeDigits, includesAny,
} from './lexicon.js';

const HONORIFICS = new Set(['ji', 'jee', 'bhai', 'bhaiya', 'didi', 'sahab', 'saab', 'sahib', ...NATIVE_HONORIFICS]);

const UNITS = {
  ek: 1, do: 2, teen: 3, chaar: 4, char: 4, paanch: 5, panch: 5,
  che: 6, chhe: 6, chah: 6, saat: 7, aath: 8, nau: 9, das: 10,
  gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16,
  satrah: 17, atharah: 18, unnis: 19, bees: 20, pachees: 25, tees: 30,
  chalis: 40, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90,
};
const FRACTIONS = { dhai: 2.5, dedh: 1.5 }; // fixed fractional values ("dhai sau" = 250)
const MULTIPLIERS = { sau: 100, hazar: 1000, hazaar: 1000, lakh: 100000 };
const ADJUSTERS = { sawa: 0.25, paune: -0.25, saadhe: 0.5 }; // "sawa do" = 2.25, "paune do" = 1.75, "saadhe paanch" = 5.5

const NUMBER_WORDS = new Set([
  ...Object.keys(UNITS), ...Object.keys(FRACTIONS),
  ...Object.keys(MULTIPLIERS), ...Object.keys(ADJUSTERS),
]);

// Words that can never be a customer name.
const NON_NAME = new Set([
  ...HONORIFICS,
  'ne', 'ka', 'ki', 'ke', 'ko', 'se', 'mein', 'me', 'par', 'pe', 'aur', 'and', 'hai', 'hain',
  'ho', 'tha', 'the', 'to', 'toh', 'bhi', 'kuch', 'aaj', 'kal', 'abhi', 'rupaye', 'rupaiye',
  'rupay', 'rupees', 'rupee', 'rs', 'likh', 'likhdo', 'udhaar', 'udhar', 'baaki', 'baki',
  'diya', 'diye', 'di', 'de', 'gaye', 'gaya', 'jama', 'wapas', 'vapas', 'chukaya', 'chukaye',
  'mile', 'mila', 'kitna', 'kitne', 'balance', 'dekho', 'batao', 'bata', 'add', 'give', 'gave',
  'on', 'me', 'my', 'i', 'you', 'to', 'took', 'taken', 'take', 'gave', 'got', 'get', 'please', 'pls', 'today',
  'yesterday', 'amount', 'total', 'credit', 'udhaari', 'paid', 'pay', 'payment', 'received', 'credit', 'owe', 'owes', 'owed', 'how', 'much', 'does',
  'is', 'what', 'the', 'a', 'of', 'for', 'from', 'record', 'note', 'borrowed', 'returned',
]);
for (const list of [NATIVE_UDHAAR, NATIVE_PAYMENT_STRONG, NATIVE_PAYMENT_WEAK, NATIVE_BALANCE, NATIVE_PARTICLES]) {
  for (const phrase of list) for (const w of phrase.split(/\s+/)) NON_NAME.add(w.toLowerCase());
}
for (const w of NOT_A_NAME) NON_NAME.add(w.toLowerCase());
const PARTICLES = new Set(['ne', 'ka', 'ki', 'ke', 'ko', 'se']);

const isCap = (t) => /^\p{Lu}/u.test(t);
const isNumeric = (t) => /^\d+(,\d{3})*(\.\d+)?$/.test(t) || /^\d+(\.\d+)?$/.test(t);

export function titleCase(s) {
  return String(s)
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(' ');
}

function tokenize(s) {
  return s
    .replace(/₹/g, ' ')
    .replace(/\brs\.?(?=\s|\d|$)/gi, ' ')
    .replace(/[^\p{L}\p{M}\p{N}.,\s]/gu, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.,]+|[.,]+$/g, ''))
    .filter(Boolean);
}

const SEGMENT_SPLIT = new RegExp(
  `(?<!\\d),|,(?!\\d{3}(?!\\d))|[?!।]+|(?<!\\brs)(?<!\\d)\\.(?=\\s|$)|\\b(?:aur|and|phir|fir|then)\\b|(?<=\\s)(?:${NATIVE_CONJ.join('|')})(?=\\s)`,
  'iu'
);

// "two hundred and fifty" / "sau aur pachaas": the conjunction belongs to the number, not between entries.
const NUMBER_AFTER = `(?=\\d|(?:${[...Object.keys(ENGLISH_NUMBERS), ...Object.keys(UNITS)].filter((w) => /^[a-z]+$/.test(w)).join('|')})\\b)`;
const NUMBER_CONJ_RE = new RegExp(`\\b(hundred|thousand|lakh|lakhs|sau|hazar|hazaar)\\s+(?:and|aur)\\s+${NUMBER_AFTER}`, 'gi');
const joinNumberConjunctions = (text) => text.replace(NUMBER_CONJ_RE, '$1 ');

// Splits an utterance into segments on commas and "aur"/"and".
// A comma inside a digit group such as "1,200" is not a separator.
function splitSegments(text) {
  return text
    .split(SEGMENT_SPLIT)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Evaluates a run of number tokens ("chaar sau pachaas", "2 hazar", "dhai sau") to integer rupees.
// Returns null when the result is zero or not a whole number (never invent an amount).
export function evalNumberRun(tokens) {
  let total = 0;
  let cur = 0;
  let adjust = 0; // pending sawa/paune adjustment
  for (const raw of tokens) {
    const t = raw.toLowerCase();
    if (isNumeric(raw)) {
      cur += parseFloat(raw.replace(/,/g, '')) + adjust;
      adjust = 0;
    } else if (t in UNITS) {
      cur += UNITS[t] + adjust;
      adjust = 0;
    } else if (t in FRACTIONS) {
      cur += FRACTIONS[t];
    } else if (t in ADJUSTERS) {
      adjust = ADJUSTERS[t];
    } else if (t in MULTIPLIERS) {
      // "sawa sau" = 125, "paune sau" = 75: bare adjuster means 1 +/- fraction
      const base = adjust !== 0 && cur === 0 ? 1 + adjust : cur || 1;
      cur = 0;
      adjust = 0;
      total += base * MULTIPLIERS[t];
    }
  }
  total += cur;
  const rounded = Math.round(total);
  if (rounded <= 0 || Math.abs(rounded - total) > 1e-9) return null;
  return rounded;
}

// Lower-case English filler that must never become a customer name in the last-resort rule.
const GENERIC_WORDS = new Set(['ok', 'okay', 'hello', 'hi', 'hey', 'chotu', 'yes', 'no', 'sorry', 'thanks', 'thank', 'new', 'old',
  'customer', 'shop', 'today', 'now', 'was', 'were', 'be', 'it', 'this', 'that', 'there', 'then', 'also']);

// Case endings glued to a native-script name ("रामचे", "రాముకు", "রামের") that never end a real name.
const NAME_SUFFIXES = ['च्या', 'चे', 'ची', 'चा', 'चं', 'ने', 'कडून', 'కు', 'గారికి', 'ను', 'ને', 'નો', 'ની', 'નું', 'க்கு', 'ിന്റെ', 'യുടെ', 'ের', 'কে', 'ଙ୍କୁ', 'ଙ୍କ', 'ನಿಗೆ', 'ರಿಗೆ'];
export function stripNameSuffix(name) {
  if (!/[^\u0000-ɏ]/.test(name)) return name;
  // Malayalam "രാമന്" (n + virama) is the same name as "രാമൻ" (chillu n)
  if (name.endsWith('ന്')) return `${name.slice(0, -2)}ൻ`;
  // Gujarati ergative "રામે"
  if (/^[઀-૿]+$/.test(name) && name.endsWith('ે') && [...name].length >= 4) return name.slice(0, -1);
  for (const suffix of NAME_SUFFIXES) {
    if (name.endsWith(suffix) && [...name].length - [...suffix].length >= 2) return name.slice(0, name.length - suffix.length);
  }
  return name;
}

function extractName(tokens) {
  const low = tokens.map((t) => t.toLowerCase());
  const isWord = (i) => /^[\p{L}\p{M}]+$/u.test(tokens[i]);
  const ok = (i, allowNum) =>
    isWord(i) &&
    !NON_NAME.has(low[i]) &&
    (!NUMBER_WORDS.has(low[i]) || (allowNum && isCap(tokens[i])));

  // 1. the word(s) before an honorific: "Sharma ji", "Ramesh Kumar bhai"
  for (let i = 1; i < tokens.length; i++) {
    if (HONORIFICS.has(low[i]) && ok(i - 1, true)) {
      let start = i - 1;
      if (start > 0 && ok(start - 1, false) && isCap(tokens[start - 1]) && isCap(tokens[start])) start--;
      const idx = [];
      for (let k = start; k < i; k++) idx.push(k);
      return { name: titleCase(tokens.slice(start, i).join(' ')), idx };
    }
  }
  // 2. first capitalized word
  for (let i = 0; i < tokens.length; i++) {
    if (isCap(tokens[i]) && ok(i, false)) return { name: titleCase(tokens[i]), idx: [i] };
  }
  // 3. the word before a particle such as "ne" / "ka"
  for (let i = 1; i < tokens.length; i++) {
    if (PARTICLES.has(low[i]) && ok(i - 1, false)) return { name: titleCase(tokens[i - 1]), idx: [i - 1] };
  }
  // 4. native-script fallback: first non-Latin word that is not a keyword or particle
  for (let i = 0; i < tokens.length; i++) {
    if (/[^\u0000-ɏ]/.test(tokens[i]) && ok(i, false)) return { name: stripNameSuffix(tokens[i]), idx: [i] };
  }
  // 5. plain lower-case Latin word (typed or lower-cased transcript): "ram credit 500"
  const hasNumber = tokens.some(isNumeric);
  for (let i = 0; hasNumber && i < tokens.length; i++) {
    if (/^[a-z]{2,}$/.test(tokens[i]) && ok(i, false) && !GENERIC_WORDS.has(low[i])) {
      return { name: titleCase(tokens[i]), idx: [i] };
    }
  }
  return { name: null, idx: [] };
}

function extractAmount(tokens, maskedIdx) {
  const masked = new Set(maskedIdx);
  let run = [];
  for (let i = 0; i <= tokens.length; i++) {
    const t = i < tokens.length && !masked.has(i) ? tokens[i] : null;
    if (t && (isNumeric(t) || NUMBER_WORDS.has(t.toLowerCase()))) {
      run.push(t);
    } else if (run.length) {
      const value = evalNumberRun(run);
      if (value !== null) return value;
      run = [];
    }
  }
  return null;
}

function detectAction(lower, hasAmount) {
  if (
    /\b(kitna|kitne|balance|how much)\b/.test(lower) ||
    (!hasAmount && /\b(owes?|owed)\b/.test(lower)) ||
    includesAny(lower, NATIVE_BALANCE) ||
    (/\b(baaki|baki) hai\b/.test(lower) && !hasAmount)
  ) {
    return 'balance';
  }
  if (includesAny(lower, NATIVE_PAYMENT_STRONG)) return 'payment';
  if (includesAny(lower, NATIVE_UDHAAR)) return 'udhaar';
  if (includesAny(lower, NATIVE_PAYMENT_WEAK)) return 'payment';
  // Strong payment words win over "udhaar" ("udhaar wapas diya" is a payment).
  if (/\b(jama|wapas|vapas|chukaya|chukaye|chuka|mile|mila|paid|received|returned|payment)\b/.test(lower)) {
    return 'payment';
  }
  if (/\b(udhaar|udhar|udhari|udar|odhar|oodhar|udhaaar|uddhar|likhdo|baaki|baki|credit|borrowed|owes?|owed|took|taken)\b/.test(lower)) return 'udhaar';
  // Weak payment words: "diya"/"diye" alone mean money was handed over.
  if (/\b(diya|diye|di|de\s*diya|de\s*diye|de\s*gaye|de\s*gaya)\b/.test(lower)) return 'payment';
  return null;
}

// "500रुपये" / "rs500": digits and letters spoken together are two tokens.
const splitDigits = (s) => s.replace(/(\d)(?=[\p{L}\p{M}])|([\p{L}\p{M}])(?=\d)/gu, '$1$2 ');

// A spoken number word in any supported language -> the token the amount evaluator understands.
function numberToken(t) {
  if (NUMBER_TOKENS[t] !== undefined) return NUMBER_TOKENS[t];
  const lower = t.toLowerCase();
  if (t !== lower) return ENGLISH_NUMBERS[lower] ?? t; // "Fifty" is a number, "Das" stays a possible name
  return ENGLISH_NUMBERS[lower] ?? t;
}

function analyse(chunk) {
  const prepared = splitDigits(normalizeDigits(chunk))
    .replace(/\blikh\s*do\b/gi, ' likhdo ')
    .replace(NATIVE_WRITE_RE, ' likhdo ');
  // Native number words (Hindi/Marathi/Telugu) become the Roman words the evaluator understands.
  const tokens = tokenize(prepared).map(numberToken);
  const { name, idx } = extractName(tokens);
  const amount = extractAmount(tokens, idx);
  const action = detectAction(tokens.join(' ').toLowerCase(), amount !== null);
  return { name, amount, action };
}

function finalize(info, lastName) {
  const name = info.name || lastName;
  if (info.action === 'balance' && name) return { action: 'balance', customer: name, amount: null };
  if ((info.action === 'udhaar' || info.action === 'payment') && name && info.amount > 0) {
    return { action: info.action, customer: name, amount: info.amount };
  }
  // A name and an amount but no action word ("ramu ke 100 rupaye"): the recogniser dropped or garbled the word.
  // In a shop ledger that is almost always udhaar, and the read-back asks for confirmation before anything is saved.
  if (!info.action && name && info.amount > 0) return { action: 'udhaar', customer: name, amount: info.amount };
  return { action: 'unknown', customer: name || null, amount: null };
}

// text -> [{ action: 'udhaar'|'payment'|'balance'|'unknown', customer, amount }]
export function parseRules(text) {
  const segments = splitSegments(joinNumberConjunctions(String(text || '').normalize('NFC')));
  const intents = [];
  let buffer = '';
  let lastName = null;

  const push = (info) => {
    const intent = finalize(info, lastName);
    if (intent.customer && intent.action !== 'unknown') lastName = intent.customer;
    intents.push(intent);
  };

  for (const seg of segments) {
    buffer = `${buffer} ${seg}`.trim();
    const info = analyse(buffer);
    const isMoney = info.action === 'udhaar' || info.action === 'payment';
    const complete =
      (info.action === 'balance' && info.name) ||
      (isMoney && info.amount !== null && (info.name || lastName));
    if (complete) {
      push(info);
      buffer = '';
    }
  }
  if (buffer) push(analyse(buffer));
  return intents;
}

export function buildReadBack(intent) {
  const name = intent.customer;
  if (intent.action === 'udhaar' && name && intent.amount > 0) {
    return `${name} ji, ${intent.amount} rupaye udhaar, theek hai?`;
  }
  if (intent.action === 'payment' && name && intent.amount > 0) {
    return `${name} ji se ${intent.amount} rupaye mile, theek hai?`;
  }
  if (intent.action === 'balance' && name) return `${name} ji ka balance dekhte hain.`;
  return 'Samajh nahi aaya, dobara boliye.';
}

// Shared validation used by /api/commit: only fully specified udhaar/payment entries may be saved.
export function validateCommitIntent(i) {
  if (!i || typeof i !== 'object') return 'intent must be an object';
  if (i.action !== 'udhaar' && i.action !== 'payment') return 'action must be udhaar or payment';
  if (typeof i.customer !== 'string' || !i.customer.trim() || i.customer.trim().length > 60) {
    return 'customer name is required (max 60 chars)';
  }
  if (!Number.isInteger(i.amount) || i.amount <= 0 || i.amount > 10_000_000) {
    return 'amount must be a positive whole number of rupees';
  }
  return null;
}
