// Guardrails for what Chotu is allowed to say. Chotu answers only from the ledger snapshot; anything
// the model produces is checked here before it reaches the user.
import { normalizeDigits } from './lexicon.js';

const numbersIn = (text) =>
  (normalizeDigits(String(text)).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => Number(n.replace(/,/g, '')));

// Every number the answer may contain: the ones present in the snapshot (amounts, balances, dates,
// times) plus counts of customers. Anything else would be a number the model made up or computed itself.
export function allowedNumbers(snapshot) {
  const allowed = new Set(numbersIn(JSON.stringify(snapshot)));
  const n = snapshot.customers?.length ?? 0;
  for (let i = 0; i <= n; i++) allowed.add(i);
  return allowed;
}

// -> { ok: true } or { ok: false, reason }
export function checkAnswer(answer, snapshot) {
  if (typeof answer !== 'string' || !answer.trim()) return { ok: false, reason: 'empty' };
  if (answer.length > 600) return { ok: false, reason: 'too long' };
  if (/https?:\/\/|www\.|```|<[a-z/][^>]*>/i.test(answer)) return { ok: false, reason: 'links or markup' };
  const allowed = allowedNumbers(snapshot);
  const stray = numbersIn(answer).find((n) => !allowed.has(n));
  if (stray !== undefined) return { ok: false, reason: `number ${stray} is not in the ledger data` };
  return { ok: true };
}
