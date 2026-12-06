import { parseUtterance } from '@/lib/parse-utterance.js';
import { buildReadBack } from '@/lib/parser.js';
import { loadLedger } from '@/lib/ledger-db.js';
import { canonicalizeIntents, loadCustomerIndex } from '@/lib/customers.js';
import { geminiKeySet } from '@/lib/gemini.js';
import { checkAnswer } from '@/lib/guard.js';
import { t } from '@/lib/i18n.js';
import { requireUser } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // seconds (Gemini may be called)

// Parses text into intents with read-back sentences. Writes nothing.
export async function POST(request) {
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const userId = auth.user.id;
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > 2000) {
    return Response.json({ error: 'text is required (max 2000 chars)' }, { status: 400 });
  }
  const lang = typeof body?.lang === 'string' ? body.lang.slice(0, 5) : 'hi';
  // With Gemini on, the ledger snapshot goes into the same call so questions need no second round trip.
  let known = [];
  let snapshot = null;
  if (geminiKeySet()) {
    try {
      const ledger = await loadLedger(lang, userId);
      known = ledger.customers;
      snapshot = ledger.snapshot;
    } catch {
      /* parsing must work even when the database is down */
    }
  }
  const result = await parseUtterance(text, lang, known, snapshot);
  // Whoever is named is mapped to the EXISTING customer when it is the same person (spelling, honorific,
  // script), so a payment lowers that customer's balance instead of creating a second line.
  try {
    const index = await loadCustomerIndex(userId);
    result.intents = await canonicalizeIntents(result.intents, index, new Map(known.map((c) => [c.id, c.shown])));
  } catch {
    /* database down: names stay as spoken */
  }
  const intents = result.intents.map((i) => ({ ...i, readBack: buildReadBack(i) }));
  // Several questions in one message: speak all of the answers, or none (then /api/ask is used).
  let answer = null;
  const asked = intents.filter((i) => i.action === 'question');
  if (asked.length && asked.every((i) => i.answer)) {
    answer = asked
      .map((i) => (snapshot && checkAnswer(i.answer, snapshot).ok ? i.answer : t(lang, 'askFail')))
      .join(' ');
  }
  return Response.json({ ...result, intents, answer });
}
