import { query } from '@/lib/db.js';
import { DEFAULT_MODEL, geminiKeySet, pingGemini } from '@/lib/gemini.js';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  let db = false;
  try {
    await query('SELECT 1');
    db = true;
  } catch {
    db = false;
  }
  const body = { ok: db, db, parserMode: geminiKeySet() ? 'gemini' : 'rules' };
  // /api/health?gemini=1 also proves the Gemini key and model work (one tiny call; not done by default).
  if (new URL(request.url).searchParams.get('gemini') === '1' && geminiKeySet()) {
    body.model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
    try {
      body.geminiOk = true;
      body.geminiMs = await pingGemini();
    } catch (err) {
      body.geminiOk = false;
      body.geminiError = err instanceof Error ? err.message : 'failed';
    }
  }
  return Response.json(body);
}
