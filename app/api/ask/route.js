import { loadLedger } from '@/lib/ledger-db.js';
import { isLang } from '@/lib/names.js';
import { answerWithGemini, geminiKeySet } from '@/lib/gemini.js';
import { detectQuestion, mentionsLedger, ruleAnswer } from '@/lib/questions.js';
import { checkAnswer } from '@/lib/guard.js';
import { t } from '@/lib/i18n.js';
import { requireUser } from '@/lib/auth.js';

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // seconds (Gemini may be called)

// POST { text, lang } -> { answer, mode }. Answers a question about the ledger in the user's language.
// Read-only: Gemini only ever sees a pre-computed snapshot, never the database, and writes nothing.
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
  const lang = isLang(body?.lang) ? body.lang : 'hi';
  if (!text || text.length > 2000) {
    return Response.json({ error: 'text is required (max 2000 chars)' }, { status: 400 });
  }

  let snapshot;
  try {
    snapshot = (await loadLedger(lang, userId)).snapshot;
  } catch {
    return Response.json({ answer: t(lang, 'dbDown'), mode: 'error' }, { status: 503 });
  }

  if (geminiKeySet()) {
    // One retry: a single transient Gemini error should not turn into a worse offline answer.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const verdict = await answerWithGemini(text, lang, snapshot);
        // Off topic: refuse without saying anything the model wrote.
        if (!verdict.relevant) return Response.json({ answer: t(lang, 'offTopic'), mode: 'refused' });
        // Grounding check: an answer containing a number that is not in the ledger data is never spoken.
        if (!checkAnswer(verdict.answer, snapshot).ok) return Response.json({ answer: t(lang, 'askFail'), mode: 'blocked' });
        return Response.json({ answer: verdict.answer, mode: 'gemini' });
      } catch {
        /* retry once, then fall through to the offline answers */
      }
    }
  }
  const kind = detectQuestion(text);
  if (!kind && !mentionsLedger(text)) return Response.json({ answer: t(lang, 'offTopic'), mode: 'refused' });
  return Response.json({ answer: ruleAnswer(kind, snapshot, lang), mode: 'rules' });
}
