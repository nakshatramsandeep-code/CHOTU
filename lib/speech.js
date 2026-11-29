// Browser speech helpers (Web Speech API). Safe to import anywhere; every function guards for missing support.

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Everything heard so far in a recognition session (finished phrases plus the one in progress).
export const transcriptOf = (results) =>
  Array.from(results || [], (r) => r?.[0]?.transcript || '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

export const hasTts = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export const getSR = () =>
  typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition;

// Best installed voice for a BCP-47 tag such as "te-IN": exact match first, then same language.
export function pickVoice(speechLang) {
  if (!hasTts()) return null;
  const voices = window.speechSynthesis.getVoices();
  const base = speechLang.split('-')[0].toLowerCase();
  return (
    voices.find((v) => v.lang.replace('_', '-').toLowerCase() === speechLang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ||
    null
  );
}

// Speaks text and resolves when finished (or after a safety timeout), so the caller can listen right after.
export function speak(text, speechLang) {
  return new Promise((resolve) => {
    if (!hasTts() || !text) return resolve();
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = speechLang;
      const voice = pickVoice(speechLang);
      if (voice) utterance.voice = voice;
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve();
        }
      };
      const timer = setTimeout(finish, 4000 + text.length * 130);
      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

// ---- wake chime: a short two-tone beep is much faster than a spoken "yes?" before listening starts ----
let audioCtx = null;

// Call from a user gesture (ticking the hands-free box) so the browser allows sound later.
export function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = audioCtx || new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch {
    /* sound is optional */
  }
}

// Plays the chime; resolves true when it played, false when sound is unavailable (caller can speak instead).
export function chime() {
  return new Promise((resolve) => {
    try {
      if (!audioCtx || audioCtx.state !== 'running') return resolve(false);
      const now = audioCtx.currentTime;
      [[880, 0], [1175, 0.09]].forEach(([freq, offset]) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.25, now + offset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.12);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.13);
      });
      setTimeout(() => resolve(true), 230);
    } catch {
      resolve(false);
    }
  });
}
