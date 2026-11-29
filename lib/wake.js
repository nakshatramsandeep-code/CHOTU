// Wake-phrase detection on speech-recognition transcripts: "Hey Chotu" (and the spellings
// recognisers produce for it, including native-script versions such as "हे छोटू" or "హే చోటు").
// The browser has no real hotword engine, so the page keeps a continuous recogniser running and
// checks each phrase with this function. The bare name "Chotu" does not activate it.

const GREETING = [
  // Latin: recognisers write "hey" many ways
  '\\b(?:hey+|hay|hei|hai|he|hi+|hello|ok|okay)\\b',
  // Devanagari (Hindi, Marathi), Telugu, Tamil, Kannada, Malayalam, Bengali, Gujarati, Punjabi, Odia, Urdu
  'हे+य?|है|ए|हाय|हेलो|ओके|హే|హాయ్|హలో|ஹே|ஹாய்|ஹலோ|ಹೇ|ಹಾಯ್|ಹಲೋ|ഹേ|ഹായ്|ഹലോ|হে|হাই|হ্যালো|હે|હાય|હેલો|ਹੇ|ਹਾਏ|ਹੈਲੋ|ହେ|ହାଏ|ହାଇ|ہیے|ہائے|ہیلو|اے',
].join('|');

const NAME =
  'chh?otu+|chh?oto+|shotu|chotto|छोटू|छोटु|छोटो|चोटू|చోటు|చోటూ|சோட்டு|சோட்டூ|ಚೋಟು|ಚೋಟೂ|ചോട്ടു|ചോട്ടൂ|ছোটু|છોટુ|ਛੋਟੂ|ଛୋଟୁ|چھوٹو|چوٹو';

const WAKE_RE = new RegExp(`(?:${GREETING})[\\s,.\\-]*(?:${NAME})`, 'iu');

// -> { matched: boolean, rest: string } where rest is whatever was said after the wake phrase.
export function splitWake(transcript) {
  const text = String(transcript || '');
  const m = WAKE_RE.exec(text);
  if (!m) return { matched: false, rest: '' };
  const rest = text.slice(m.index + m[0].length).replace(/^[\s,.:;!?।\-–]+/u, '').trim();
  return { matched: true, rest };
}

// A command is worth acting on directly only if something substantial followed the wake phrase.
export const hasCommand = (rest) => rest.replace(/[\s,.:;!?।]/gu, '').length >= 4;
