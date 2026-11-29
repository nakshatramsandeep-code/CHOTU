// General questions about the ledger ("how much is the total udhaar?", "who owes the most?", ...).
// Without Gemini these are recognised by keyword and answered from the ledger snapshot with fixed
// templates in the user's language; with Gemini, /api/ask answers any question from the same snapshot.
import { t } from './i18n.js';
import { NATIVE_BALANCE, NATIVE_UDHAAR } from './lexicon.js';

const TOTAL = ['total', 'overall', 'everyone', 'all', 'kul', 'sabka', 'sabhi', 'saara', 'सब', 'कुल', 'सारा', 'सभी', 'మొత్తం', 'எல்லா', 'மொத்த', 'ಒಟ್ಟು', 'എല്ലാ', 'മൊത്തം', 'মোট', 'সব', 'કુલ', 'બધા', 'ਕੁੱਲ', 'ਸਾਰੇ', 'ମୋଟ', 'ସମସ୍ତ', 'کل', 'تمام'];
const TODAY = ['today', 'aaj', 'आज', 'ఈ రోజు', 'ఇవాళ', 'இன்று', 'ಇಂದು', 'ഇന്ന്', 'আজ', 'આજે', 'ਅੱਜ', 'ଆଜି', 'آج'];
const MONTH = ['month', 'mahine', 'mahina', 'इस महीने', 'महीने', 'महिन्यात', 'महिना', 'నెల', 'மாதம்', 'ತಿಂಗಳು', 'മാസം', 'মাস', 'મહિને', 'ਮਹੀਨੇ', 'ମାସ', 'ماہ'];
const TOP = ['most', 'highest', 'biggest', 'sabse zyada', 'sabse jyada', 'सबसे ज़्यादा', 'सबसे ज्यादा', 'सर्वात जास्त', 'అందరికంటే ఎక్కువ', 'ఎక్కువ', 'அதிக', 'ಅತಿ ಹೆಚ್ಚು', 'ഏറ്റവും', 'সবচেয়ে', 'સૌથી', 'ਸਭ ਤੋਂ ਵੱਧ', 'ସବୁଠାରୁ', 'سب سے زیادہ'];
// A question must mention money/ledger words, otherwise random speech would be "answered".
const LEDGER = [/\b(kitna|kitne|baaki|baki|udhaar|udhar|balance|due|owe|owes|collection|jama|mila|mile|credit|paid|given)\b/i, ...[...NATIVE_BALANCE, ...NATIVE_UDHAAR].map((w) => new RegExp(w, 'u')), /how much/i];

const hasAny = (text, words) => words.some((w) => (/^[a-z ]+$/i.test(w) ? new RegExp(`\\b${w}\\b`, 'i').test(text) : text.includes(w)));

// Does the text mention money or the ledger at all? Used to tell "off topic" from "ledger question I cannot answer offline".
export const mentionsLedger = (text) => LEDGER.some((re) => re.test(String(text || '').toLowerCase()));

// -> 'top' | 'today' | 'month' | 'total' | null
export function detectQuestion(text) {
  const s = String(text || '').toLowerCase();
  if (!LEDGER.some((re) => re.test(s))) return null;
  if (hasAny(s, TOP)) return 'top';
  if (hasAny(s, TODAY)) return 'today';
  if (hasAny(s, MONTH)) return 'month';
  if (hasAny(s, TOTAL)) return 'total';
  return null;
}

// Fixed-template answer from a snapshot (see lib/snapshot.js); null kind or no data -> askFail.
export function ruleAnswer(kind, snapshot, lang) {
  const { totals, customers } = snapshot;
  const owing = customers.filter((c) => c.balance > 0);
  if (kind === 'total') {
    return owing.length === 0
      ? t(lang, 'ansNone')
      : t(lang, 'ansTotal', { b: totals.outstanding, c: owing.length });
  }
  if (kind === 'today') return t(lang, 'ansToday', { g: totals.today.given, r: totals.today.received });
  if (kind === 'month') return t(lang, 'ansMonth', { g: totals.month.given, r: totals.month.received });
  if (kind === 'top') {
    if (owing.length === 0) return t(lang, 'ansNone');
    const top = owing.reduce((a, b) => (b.balance > a.balance ? b : a));
    return t(lang, 'ansTop', { n: top.name, b: top.balance });
  }
  return t(lang, 'askFail');
}
