'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LANGS, DEFAULT_LANG, langInfo, t, yesNo, ackLines } from '@/lib/i18n.js';
import { splitWake, hasCommand } from '@/lib/wake.js';
import { api, post } from '@/lib/api.js';
import { rupees } from '@/lib/format.js';
import { sleep, hasTts, getSR, pickVoice, speak, chime, unlockAudio, transcriptOf } from '@/lib/speech.js';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Calendar from '../Calendar.js';

const AVATAR_BG = ['#ffe9b8', '#dfe8ff', '#d9f5e6', '#ffdede', '#eadcff', '#d6f1f7'];

const Icon = ({ d }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const sameName = (c, name) => [c.canonical, c.name].some((n) => n?.toLowerCase() === name.toLowerCase());

const isMoney = (i) => i.action === 'udhaar' || i.action === 'payment';

export default function Home() {
  const router = useRouter();
  const [me, setMe] = useState(null); // the signed-in user: { name, shopName, picture }
  const [lang, setLang] = useState(DEFAULT_LANG);
  const [health, setHealth] = useState(null);
  const [parserUsed, setParserUsed] = useState(null);
  const [fallbackNote, setFallbackNote] = useState('');
  const [khata, setKhata] = useState([]);
  const [totals, setTotals] = useState(null);
  const [today, setToday] = useState('');
  const [period, setPeriod] = useState('today'); // today | month | all
  const [calendar, setCalendar] = useState(null); // { customerId } while the calendar is open
  const [text, setText] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | listening | thinking | speaking
  const [speechOk, setSpeechOk] = useState(true);
  const [voiceMissing, setVoiceMissing] = useState(false);
  const [pending, setPending] = useState(null); // { intents, rawText }
  const [lines, setLines] = useState([]); // what the app said / shows as answer
  const [status, setStatus] = useState('');

  const flowRef = useRef(0); // bumped to cancel any running voice conversation
  const recRef = useRef(null);
  const khataSeq = useRef(0); // numbers khata requests so a late, older response is ignored
  const khataRef = useRef([]); // latest customer list, to show spoken names the way the list shows them
  const decisionRef = useRef(null); // resolves the spoken yes/no wait (also used by the buttons)
  const langRef = useRef(lang);
  langRef.current = lang;

  // Hands-free ("say Chotu") mode: a continuous recogniser waits for the wake word.
  const [handsFree, setHandsFree] = useState(false);
  const [busyFlow, setBusyFlow] = useState(false);
  const [wakeError, setWakeError] = useState('');
  const handsFreeRef = useRef(false);
  const wakeRecRef = useRef(null);
  const depthRef = useRef(0); // >0 while a conversation turn is running
  const wakeHandlerRef = useRef(() => {});
  const wakeFailRef = useRef(0);

  const speechLang = () => langInfo(langRef.current).speech;
  const shownName = (name) => khataRef.current.find((c) => sameName(c, name))?.name ?? name;
  const say = useCallback(async (msg) => {
    setStatus(msg);
    setPhase('speaking');
    await speak(msg, speechLang());
    setPhase((p) => (p === 'speaking' ? 'idle' : p));
  }, []);

  // Responses can arrive out of order (for example right after a language change, when the new language
  // needs its names converted first). Only the newest request may update the screen.
  const loadKhata = useCallback(async () => {
    const mine = ++khataSeq.current;
    const { data } = await api(`/api/khata?lang=${langRef.current}`);
    if (mine !== khataSeq.current) return khataRef.current; // a newer request is in flight or done
    if (!data) return khataRef.current; // server unreachable: keep showing what we had
    khataRef.current = data?.customers || [];
    setKhata(data?.customers || []);
    setTotals(data?.totals || null);
    setToday(data?.today || '');
    return khataRef.current;
  }, []);

  useEffect(() => {
    setSpeechOk(Boolean(getSR()));
    try {
      const saved = localStorage.getItem('chotu-lang');
      if (saved && LANGS.some((l) => l.code === saved)) setLang(saved);
    } catch {
      /* storage unavailable */
    }
    api('/api/health').then(({ data }) => setHealth(data || { ok: false, db: false, parserMode: 'rules' }));
    // First sign-in: ask for the person's name and the shop's name before anything else.
    api('/api/me').then(({ ok, data }) => {
      if (!ok || !data?.user) return;
      setMe(data.user);
      if (!data.user.shopName) router.replace('/profile?setup=1');
    });
    loadKhata();
  }, [loadKhata, router]);

  // Customer names are shown in the chosen language, so reload them when it changes.
  useEffect(() => {
    loadKhata();
  }, [lang, loadKhata]);

  // Re-read totals when the tab becomes visible again (the "today" tab must not go stale overnight).
  useEffect(() => {
    const refresh = () => document.visibilityState === 'visible' && loadKhata();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    const timer = setInterval(refresh, 60000); // also catches midnight while the page stays open
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [loadKhata]);

  // Tell the user when this device has no voice for the chosen language.
  useEffect(() => {
    const check = () => setVoiceMissing(hasTts() && window.speechSynthesis.getVoices().length > 0 && !pickVoice(langInfo(lang).speech));
    check();
    if (hasTts()) window.speechSynthesis.addEventListener?.('voiceschanged', check);
    return () => hasTts() && window.speechSynthesis.removeEventListener?.('voiceschanged', check);
  }, [lang]);

  function changeLang(code) {
    cancelFlow();
    setLang(code);
    setPending(null);
    setLines([]);
    setStatus('');
    try {
      localStorage.setItem('chotu-lang', code);
    } catch {
      /* ignore */
    }
  }

  function cancelFlow() {
    flowRef.current += 1;
    decisionRef.current?.(null); // resolve a pending yes/no wait so its turn can finish
    decisionRef.current = null;
    try {
      stopListening();
      if (hasTts()) window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
    setPhase('idle');
  }

  // Stops the command recogniser on purpose (so listen() must not retry).
  function stopListening() {
    const rec = recRef.current;
    if (!rec) return;
    rec.__stopped = true;
    try {
      rec.abort();
    } catch {
      /* ignore */
    }
  }

  // One recognition attempt -> { heard, retry }. retry = the mic or recogniser was not ready (not a real "no speech").
  // The recogniser keeps running through pauses between sentences and is stopped only after `silenceMs` of quiet
  // once the speaker has said something (or `firstMs` if they never start), so long messages are heard in full.
  const listenOnce = useCallback(
    ({ silenceMs = 1800, firstMs = 8000, maxMs = 60000 } = {}) =>
      new Promise((resolve) => {
        const SR = getSR();
        if (!SR) return resolve({ heard: null, retry: false });
        const rec = new SR();
        rec.lang = speechLang();
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        let heard = '';
        let error = null;
        let quietTimer = null;
        const stopSoon = (ms) => {
          clearTimeout(quietTimer);
          quietTimer = setTimeout(() => {
            try {
              rec.stop(); // delivers what was heard, then ends
            } catch {
              /* ignore */
            }
          }, ms);
        };
        const hardStop = setTimeout(() => {
          try {
            rec.abort(); // a recogniser that never ends must not freeze the conversation
          } catch {
            /* ignore */
          }
        }, maxMs);
        rec.onstart = () => {
          setPhase('listening');
          stopSoon(firstMs);
        };
        rec.onresult = (e) => {
          heard = transcriptOf(e.results); // everything said so far, interim included
          stopSoon(silenceMs); // still talking: restart the quiet timer
        };
        rec.onerror = (e) => {
          error = e.error;
        };
        rec.onend = () => {
          clearTimeout(quietTimer);
          clearTimeout(hardStop);
          if (recRef.current === rec) recRef.current = null;
          setPhase((p) => (p === 'listening' ? 'idle' : p));
          const notReady = error === 'audio-capture' || (error === 'aborted' && !rec.__stopped);
          resolve({ heard: heard || null, retry: !heard && notReady });
        };
        recRef.current = rec;
        try {
          rec.start();
        } catch {
          clearTimeout(quietTimer);
          clearTimeout(hardStop);
          recRef.current = null;
          resolve({ heard: null, retry: true });
        }
      }),
    []
  );

  // One recognition turn; resolves with the transcript or null. Retries once if the mic was still busy
  // (right after the wake listener or the spoken prompt released it).
  const listen = useCallback(async (options) => {
    const id = flowRef.current;
    for (let attempt = 0; attempt < 2; attempt++) {
      const { heard, retry } = await listenOnce(options);
      if (heard || !retry || id !== flowRef.current) return heard;
      await sleep(400);
      if (id !== flowRef.current) return null;
    }
    return null;
  }, [listenOnce]);

  // Waits for a spoken yes/no, or a tap on the Yes/No buttons, whichever comes first.
  const awaitDecision = useCallback(
    () =>
      new Promise((resolve) => {
        const decide = (verdict) => {
          if (decisionRef.current === decide) decisionRef.current = null;
          stopListening();
          resolve(verdict);
        };
        decisionRef.current = decide;
        listen({ silenceMs: 700, firstMs: 8000, maxMs: 15000 }).then((heardText) => {
          if (decisionRef.current !== decide) return; // a button (or a newer turn) already answered
          decide(heardText ? yesNo(langRef.current, heardText) : null);
        });
      }),
    [listen]
  );

  // Spoken answers for balance questions, general questions and off-topic remarks.
  // fresh = entries were just saved, so re-read the ledger instead of using what the parse call saw.
  async function composeAnswers(spec, fresh) {
    const l = langRef.current;
    const parts = [];
    if (spec.balances.length) {
      const list = await loadKhata();
      for (const name of spec.balances) {
        const row = list.find((c) => sameName(c, name));
        if (!row) parts.push(t(l, 'balNone', { n: shownName(name) }));
        else if (row.balance > 0) parts.push(t(l, 'balOwes', { n: row.name, b: row.balance }));
        else if (row.balance < 0) parts.push(t(l, 'balAdv', { n: row.name, b: -row.balance }));
        else parts.push(t(l, 'balClear', { n: row.name }));
      }
    }
    if (spec.question) {
      let answer = fresh ? null : spec.answer;
      if (!answer) answer = (await post('/api/ask', { text: spec.questionText, lang: l })).data?.answer;
      parts.push(answer || t(l, 'askFail'));
    }
    if (spec.offtopic) parts.push(t(l, 'offTopic'));
    return parts;
  }

  async function saveIntents(intents, rawText, spec) {
    const l = langRef.current;
    setPhase('thinking');
    const { ok, data } = await post('/api/commit', {
      intents: intents.map(({ action, customer, amount }) => ({ action, customer, amount })),
      rawText,
      lang: l,
    });
    setPending(null);
    if (!ok || !data?.results) {
      await say(t(l, 'saveFail'));
      return;
    }
    const ack = ackLines(l, data.results).join(' ');
    setLines([]);
    await loadKhata();
    // Everything below is read from the database AFTER the save: the totals in the acknowledgement come from the
    // saved ledger, and balances/questions from the same message are answered from the updated ledger.
    const extra = spec ? await composeAnswers(spec, true) : [];
    await say([ack, ...extra].join(' '));
  }

  // The whole message is parsed first. Entries are read back and confirmed; balances and questions from the
  // same message are answered after the entries are saved (or straight away when there is nothing to save).
  async function handle(input, voice, id) {
    const alive = () => id === flowRef.current;
    const l = langRef.current;
    setPhase('thinking');
    setPending(null);
    setLines([]);
    setFallbackNote('');
    const { ok, data } = await post('/api/parse', { text: input, lang: l });
    if (!alive()) return;
    if (!ok || !data) {
      // no data at all = the server could not be reached (or timed out); otherwise it just was not understood
      await say(t(l, data ? 'huh' : 'dbDown'));
      return;
    }
    setParserUsed(data.mode);
    if (data.fallback) setFallbackNote(data.fallbackReason || 'error');

    const money = data.intents.filter(isMoney);
    const questions = data.intents.filter((i) => i.action === 'question');
    const spec = {
      balances: data.intents.filter((i) => i.action === 'balance').map((i) => i.customer),
      question: questions.length > 0,
      answer: data.answer,
      questionText: questions.map((q) => q.question).filter(Boolean).join(' ') || input,
      offtopic: data.intents.some((i) => i.action === 'offtopic'),
    };
    const unknowns = data.intents.filter((i) => i.action === 'unknown');
    const notes = [];
    if (unknowns.length) {
      const named = unknowns.find((u) => u.customer);
      notes.push(named ? t(l, 'missAmount', { n: shownName(named.customer) }) : t(l, 'huh'));
    }

    if (!money.length) {
      const parts = [...(await composeAnswers(spec, false)), ...notes];
      if (!alive()) return;
      if (!parts.length) parts.push(t(l, 'huh'));
      setLines(parts);
      await say(parts.join(' '));
      return;
    }

    const readBacks = money.map((i) => t(l, i.action === 'udhaar' ? 'qUdhaar' : 'qPayment', { n: shownName(i.customer), a: i.amount }));
    // Only the entries are read back. Any balance is shared AFTER the database has been updated (see saveIntents).
    const parts = [...notes, ...readBacks, t(l, 'askYn')];
    setLines(parts);
    setPending({ intents: money, rawText: input, spec });
    await say(parts.join(' '));
    if (!alive() || !voice) return;

    // Spoken confirmation: two tries, anything unclear is treated as "do not save".
    let verdict = null;
    for (let attempt = 0; attempt < 2 && !verdict; attempt++) {
      verdict = await awaitDecision();
      if (!alive()) return;
      if (!verdict && attempt === 0) await say(t(l, 'retryYn'));
      if (!alive()) return;
    }
    if (verdict === 'yes') {
      await saveIntents(money, input, spec);
    } else {
      setPending(null);
      setLines([]);
      const extra = await composeAnswers(spec, false);
      await say([t(l, 'cancelled'), ...extra].join(' '));
    }
  }

  function abortWake() {
    const rec = wakeRecRef.current;
    wakeRecRef.current = null; // cleared first so onend does not restart it
    try {
      rec?.abort();
    } catch {
      /* ignore */
    }
  }

  // Continuous recogniser that only reacts to the wake word. Chrome ends it on its own every
  // so often, so onend restarts it while hands-free mode is on and no turn is running.
  function startWake() {
    const SR = getSR();
    if (!SR || wakeRecRef.current || !handsFreeRef.current || depthRef.current > 0) return;
    const rec = new SR();
    rec.lang = speechLang();
    rec.continuous = true;
    rec.interimResults = true; // react to the wake word without waiting for Chrome to finalise the phrase
    rec.startedAt = Date.now();
    let timer = null;
    let pendingRest = null; // text after an interim "Hey Chotu" that has not been acted on yet
    let fired = false;
    const fire = (rest) => {
      if (fired) return;
      fired = true;
      clearTimeout(timer);
      abortWake();
      wakeHandlerRef.current(rest);
    };
    rec.onresult = (e) => {
      // Everything heard in this session, so a long message split into several phrases is kept whole.
      const { matched, rest } = splitWake(transcriptOf(e.results));
      if (!matched) return;
      clearTimeout(timer);
      pendingRest = rest;
      // Each new word restarts the wait. After "Hey Chotu" alone a short pause is enough; once a command has
      // started, wait for a longer pause so that the whole message (several sentences) is captured first.
      timer = setTimeout(() => fire(pendingRest), hasCommand(rest) ? 1800 : 500);
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        handsFreeRef.current = false;
        setHandsFree(false);
        setWakeError('micBlocked');
      } else if (e.error === 'audio-capture') {
        setWakeError('micBlocked');
      } else if (e.error === 'network') {
        setWakeError('netErr');
      } else if (e.error === 'language-not-supported') {
        setWakeError('noSpeech');
      } else if (e.error === 'no-speech' || e.error === 'aborted') {
        setWakeError('');
      }
    };
    rec.onend = () => {
      clearTimeout(timer);
      if (wakeRecRef.current !== rec) return; // we stopped it on purpose
      // Chrome can end the session right after "Hey Chotu" without a final result: do not lose the wake word.
      if (pendingRest !== null && !fired) return fire(pendingRest);
      wakeRecRef.current = null;
      // Chrome ends continuous sessions after silence; restart, backing off if it keeps failing.
      const quick = Date.now() - rec.startedAt < 1500;
      wakeFailRef.current = quick ? Math.min(wakeFailRef.current + 1, 6) : 0;
      if (handsFreeRef.current && depthRef.current === 0) setTimeout(startWake, 300 + wakeFailRef.current * 700);
    };
    wakeRecRef.current = rec;
    try {
      rec.start();
    } catch {
      wakeRecRef.current = null;
      setTimeout(startWake, 1000); // e.g. "already started" while the old session is still closing
    }
  }

  // Runs one conversation turn: cancels anything older, pauses the wake listener, then resumes it after.
  async function runFlow(fn) {
    cancelFlow();
    abortWake();
    const id = flowRef.current;
    depthRef.current += 1;
    setBusyFlow(true);
    try {
      await sleep(120); // let the mic be released (listen() retries once if it is still busy)
      if (id !== flowRef.current) return;
      await fn(id);
    } finally {
      depthRef.current -= 1;
      if (depthRef.current === 0) setBusyFlow(false);
    }
  }

  // Command spoken (or typed-by-voice): listen for it unless it came with the wake word.
  function voiceTurn(initial, acknowledge) {
    return runFlow(async (id) => {
      let heard = initial;
      if (!heard) {
        // A short chime (about 0.2 s) instead of a spoken prompt; speak only if sound is unavailable.
        if (acknowledge && !(await chime())) await say(t(langRef.current, 'wakeAck'));
        if (id !== flowRef.current) return;
        heard = await listen();
        if (id !== flowRef.current) return;
      }
      if (!heard) {
        await say(t(langRef.current, 'noHear'));
        return;
      }
      setText(heard);
      await handle(heard, true, id);
      setText('');
    });
  }

  wakeHandlerRef.current = (rest) => voiceTurn(hasCommand(rest) ? rest : null, true);

  useEffect(() => {
    handsFreeRef.current = handsFree;
    if (handsFree && !busyFlow) startWake();
    return () => abortWake();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handsFree, busyFlow, lang]);

  // Watchdog: restarts a missing wake listener (a lost restart, a failed start, a flow that ended in a
  // way nobody noticed) and renews sessions that Chrome silently stops delivering events for.
  useEffect(() => {
    if (!handsFree) return undefined;
    const id = setInterval(() => {
      if (!handsFreeRef.current || depthRef.current > 0 || document.visibilityState === 'hidden') return;
      const rec = wakeRecRef.current;
      if (!rec) startWake();
      else if (Date.now() - rec.startedAt > 45000) {
        abortWake();
        startWake();
      }
    }, 3000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handsFree]);

  function toggleHandsFree() {
    setWakeError('');
    if (!getSR()) {
      setWakeError('noSpeech');
      return;
    }
    unlockAudio(); // this click is the user gesture that lets the chime play later
    setHandsFree((v) => !v);
  }

  async function startVoice() {
    if (recRef.current && phase === 'listening' && !decisionRef.current) {
      recRef.current.stop(); // tap again to finish early
      return;
    }
    await voiceTurn(null, false);
  }

  async function submitText() {
    const input = text.trim();
    if (!input) return;
    await runFlow((id) => handle(input, false, id));
    setText('');
  }

  async function onYes() {
    if (decisionRef.current) return decisionRef.current('yes');
    if (!pending) return;
    await runFlow(() => saveIntents(pending.intents, pending.rawText, pending.spec));
  }

  async function onNo() {
    if (decisionRef.current) return decisionRef.current('no');
    const spec = pending?.spec;
    setPending(null);
    setLines([]);
    const extra = spec ? await composeAnswers(spec, false) : [];
    await say([t(langRef.current, 'cancelled'), ...extra].join(' '));
  }

  const parserMode = health?.parserMode === 'gemini' ? 'gemini' : 'rules';
  const shownParser = parserUsed || parserMode;
  const busy = phase === 'thinking';
  const locale = langInfo(lang).speech;
  const stat = totals?.[period] || { given: 0, received: 0 };
  const dateOf = (key, opts) => new Date(`${key}T12:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', ...opts });
  const periodLabel = !today
    ? ''
    : period === 'today'
      ? dateOf(today, { day: 'numeric', month: 'long', year: 'numeric' })
      : period === 'month'
        ? dateOf(today, { month: 'long', year: 'numeric' })
        : t(lang, 'all');

  return (
    <main className="app" dir={lang === 'ur' ? 'rtl' : 'ltr'}>
      <header className="hero">
        <div className="hero-top">
          <select className="pill-select" value={lang} onChange={(e) => changeLang(e.target.value)} aria-label={langInfo(lang).name}>
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
          <Link href="/profile" className="profile-chip" aria-label="Profile">
            {me?.picture ? <img src={me.picture} alt="" width="28" height="28" referrerPolicy="no-referrer" /> : <span>{[...(me?.name || me?.shopName || '?')][0]}</span>}
          </Link>
          <span className={`badge ${shownParser}`} title={shownParser === 'gemini' ? 'Parser: Gemini' : 'Parser: rules'}>
            {t(lang, shownParser === 'gemini' ? 'parserGemini' : 'parserRules')}
          </span>
        </div>
        <h1>{me?.shopName || t(lang, 'appName')}</h1>
        {me?.name && <p className="hero-owner">{me.name}</p>}
        <p className="hero-label">{t(lang, 'totalDue')}</p>
        <p className="hero-amount">{rupees(totals?.outstanding ?? 0)}</p>
        {parserMode === 'rules' && (
          <p className="note" title="Gemini key not set: using rule-based parser">
            {t(lang, 'noKey')}
          </p>
        )}
        {fallbackNote && (
          <p className="note warn" title={fallbackNote}>
            {t(lang, 'fallback')}
          </p>
        )}
        {health && !health.db && <p className="note warn">{t(lang, 'dbDown')}</p>}
        {voiceMissing && <p className="note">{t(lang, 'noVoice')}</p>}
      </header>

      <section className="sheet">
        <div className="seg" role="tablist">
          {['today', 'month', 'all'].map((p) => (
            <button key={p} role="tab" aria-selected={period === p} className={period === p ? 'on' : ''} onClick={() => setPeriod(p)}>
              {t(lang, p)}
            </button>
          ))}
        </div>
        <div className="period-row">
          <strong>{periodLabel}</strong>
        </div>
        <div className="tiles">
          <div className="tile give">
            <span>{t(lang, 'given')}</span>
            <strong>{rupees(stat.given)}</strong>
          </div>
          <div className="tile get">
            <span>{t(lang, 'received')}</span>
            <strong>{rupees(stat.received)}</strong>
          </div>
        </div>

        <div className="voice">
          <button className={`bolo ${phase}`} onClick={startVoice} disabled={!speechOk || busy}>
            {phase === 'listening' ? t(lang, 'listening') : phase === 'speaking' ? '🔊' : phase === 'thinking' ? '…' : t(lang, 'bolo')}
          </button>
          {!speechOk && <p className="note dark">{t(lang, 'noSpeech')}</p>}
          <label className="wake">
            <input type="checkbox" checked={handsFree} onChange={toggleHandsFree} disabled={!speechOk} />
            <span>{t(lang, 'wake')}</span>
          </label>
          {handsFree && !busyFlow && (
            <p className="hearing">
              👂 {t(lang, 'listening')}
            </p>
          )}
          {wakeError && <p className="note warn dark">{t(lang, wakeError)}</p>}
          <form
            className="typebox"
            onSubmit={(e) => {
              e.preventDefault();
              submitText();
            }}
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t(lang, 'placeholder')}
              aria-label={t(lang, 'placeholder')}
              enterKeyHint="send"
            />
            <button type="submit" disabled={busy || !text.trim()}>
              {t(lang, 'send')}
            </button>
          </form>
        </div>

        {lines.length > 0 && (
          <div className={`card ${pending ? 'confirm' : 'answer'}`} aria-live="polite">
            <h2>{pending ? t(lang, 'confirm') : '💬'}</h2>
            <ul>
              {lines.map((a, n) => (
                <li key={n}>{a}</li>
              ))}
            </ul>
            {pending && (
              <div className="row">
                <button className="yes" onClick={onYes} disabled={busy}>
                  {t(lang, 'yes')}
                </button>
                <button className="no" onClick={onNo} disabled={busy}>
                  {t(lang, 'no')}
                </button>
              </div>
            )}
          </div>
        )}

        {status && lines.length === 0 && (
          <p className="status" role="status">
            {status}
          </p>
        )}

        <div className="section-head">
          <h2>{t(lang, 'balances')}</h2>
          <Link href="/transactions" className="link-btn">
            {t(lang, 'allTx')} ›
          </Link>
        </div>
        {khata.length === 0 ? (
          <p className="muted">{t(lang, 'empty')}</p>
        ) : (
          <ul className="people">
            {khata.map((c) => (
              <li key={c.id}>
                <button className="person" onClick={() => setCalendar({ customerId: c.id })} aria-label={`${c.name} – ${t(lang, 'calendar')}`}>
                  <span className="avatar" style={{ background: AVATAR_BG[[...c.name].reduce((s, ch) => s + ch.codePointAt(0), 0) % AVATAR_BG.length] }}>
                    {[...c.name][0]}
                  </span>
                  <span className="grow">{c.name}</span>
                  <strong className={c.balance > 0 ? 'owes' : c.balance < 0 ? 'advance' : 'zero'}>{rupees(c.balance)}</strong>
                </button>
              </li>
            ))}
          </ul>
        )}

      </section>

      <nav className="dock" aria-label="Main">
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label={t(lang, 'balances')}>
          <Icon d="M3 7h18v12H3zM3 7l2-3h14l2 3M16 13h2" />
        </button>
        <button onClick={() => setCalendar({ customerId: '' })} aria-label={t(lang, 'calendar')}>
          <Icon d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />
        </button>
        <button className="dock-mic" onClick={startVoice} disabled={!speechOk || busy} aria-label={t(lang, 'bolo')}>
          <Icon d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4" />
        </button>
        <Link href="/transactions" className="dock-link" aria-label={t(lang, 'allTx')}>
          <Icon d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </Link>
      </nav>

      {calendar && (
        <Calendar
          lang={lang}
          customers={khata}
          initialCustomerId={calendar.customerId}
          todayKey={today || new Date().toISOString().slice(0, 10)}
          onClose={() => setCalendar(null)}
        />
      )}
    </main>
  );
}
