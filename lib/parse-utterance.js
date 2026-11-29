import { parseRules } from './parser.js';
import { detectQuestion } from './questions.js';
import { geminiKeySet, parseWithGemini } from './gemini.js';

// Uses Gemini when a key is set and the call succeeds; otherwise the rule-based parser.
// Returns { mode: "gemini" | "rules", intents, fallback?, fallbackReason? }.
export async function parseUtterance(text, lang = 'hi', known = [], snapshot = null) {
  let fallbackReason = null;
  if (geminiKeySet()) {
    try {
      const intents = await parseWithGemini(text, lang, known, snapshot);
      if (intents) return { mode: 'gemini', intents };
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
