import { parseRules } from './parser.js';
import { detectQuestion } from './questions.js';
import { geminiKeySet, parseWithGemini } from './gemini.js';
import { nameAppearsInText } from './translit.js';
import { nameKey } from './customer-match.js';
import { NOT_A_NAME, NATIVE_PARTICLES } from './lexicon.js';

const isMoney = (i) => i.action === 'udhaar' || i.action === 'payment';
const NAMED = ['udhaar', 'payment', 'balance'];
// Grammar words Gemini sometimes returns when no name was said: pronouns, "name", and postpositions (पर, में, ...).
const POSTPOSITIONS = ['पर', 'में', 'मे', 'पे', 'पास', 'वर', 'मध्ये', 'లో', 'మీద', 'ல்', 'மேல்', 'ಮೇಲೆ', 'ಲ್ಲಿ', 'ൽ', 'ে', 'তে', 'ઉપર', 'માં', 'ਉੱਤੇ', 'ਵਿੱਚ', 'ଉପରେ', 'پر', 'میں', 'on', 'in', 'at', 'for', 'of', 'to', 'ke', 'ka', 'ki', 'ko', 'ne', 'se'];
const STOP = new Set([...NOT_A_NAME, ...POSTPOSITIONS, ...NATIVE_PARTICLES].map((w) => w.normalize('NFC').toLowerCase()));
const isPronoun = (name) => String(name).normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean).every((w) => STOP.has(w));

// Gemini may "complete" a message with a customer that was never mentioned ("write 10000 in my name" -> Mohan).
// A name only stands when it (or its form in the shown script) can be found in what was actually said.
export function dropInventedNames(intents, text, known = []) {
  return intents.map((i) => {
    if (!NAMED.includes(i.action) || !i.customer) return i;
    if (isPronoun(i.customer)) return { action: 'unknown', customer: null, amount: null };
    const key = nameKey(i.customer);
    const also = known.filter((c) => nameKey(c.name) === key).flatMap((c) => [c.name, c.shown].filter(Boolean));
    if (nameAppearsInText([i.customer, ...also], text)) return i;
    return { action: 'unknown', customer: null, amount: null };
  });
}

// Speech recognisers garble the action word ("udhaar" -> "puchhya") and Gemini then calls the message a question.
// When Gemini found nothing to record but the rule parser finds a name and an amount, use that: the read-back asks
// for confirmation before anything is saved. Off-topic and refused messages are never rescued.
export function rescueWithRules(intents, text, known = []) {
  if (!intents.length) return intents;
  const rules = parseRules(text).filter((i) => isMoney(i) && !isPronoun(i.customer));
  if (!rules.length) return intents;
  if (intents.every((i) => i.action === 'unknown' || i.action === 'question')) return rules;
  // Garbled speech is sometimes called off-topic. A SHORT message naming a customer who already exists is not an
  // attack; "write 5000 for admin" (no such customer) stays refused.
  const short = String(text).trim().split(/\s+/).length <= 8;
  const namesExisting = rules.every((r) => known.some((c) => nameAppearsInText([c.name, c.shown].filter(Boolean), r.customer)));
  if (short && namesExisting && intents.every((i) => i.action === 'offtopic' || i.action === 'unknown' || i.action === 'question')) return rules;
  return intents;
}

// Uses Gemini when a key is set and the call succeeds; otherwise the rule-based parser.
// Returns { mode: "gemini" | "rules", intents, fallback?, fallbackReason? }.
export async function parseUtterance(text, lang = 'hi', known = [], snapshot = null) {
  let fallbackReason = null;
  if (geminiKeySet()) {
    try {
      const intents = await parseWithGemini(text, lang, known, snapshot);
      if (intents) return { mode: 'gemini', intents: rescueWithRules(dropInventedNames(intents, text, known), text, known) };
    } catch (err) {
      fallbackReason = err instanceof Error ? err.message : 'Gemini failed';
    }
  }
  let intents = parseRules(text);
  // Nothing actionable was found: it may be a general question ("total udhaar?", "who owes most?").
  if (intents.every((i) => i.action === 'unknown' && !i.customer) && detectQuestion(text)) {
    intents = [{ action: 'question', customer: null, amount: null }];
  }
  const result = { mode: 'rules', intents };
  if (fallbackReason) {
    result.fallback = true;
    result.fallbackReason = fallbackReason;
  }
  return result;
}
