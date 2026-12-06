import Link from 'next/link';
import HomeCta from './HomeCta.js';

export const metadata = {
  title: { absolute: 'Chotu Khata - say it, and it is in your khata' },
  description: 'Chotu Khata is a voice-first udhaar and payment ledger for kirana shopkeepers. Speak in Hindi, Marathi, Telugu, Tamil and 9 more languages. Install it on your phone.',
};

const LANGUAGES = ['हिन्दी', 'मराठी', 'తెలుగు', 'தமிழ்', 'ಕನ್ನಡ', 'മലയാളം', 'বাংলা', 'ગુજરાતી', 'ਪੰਜਾਬੀ', 'ଓଡ଼ିଆ', 'اردو', 'मारवाड़ी', 'English'];

const STEPS = [
  { n: '1', title: 'Say it', text: 'Tap the mic and say "Ramu ke 100 rupaye udhaar" in your own language, or just type it. You can even say "Hey Chotu" hands-free.' },
  { n: '2', title: 'Confirm it', text: 'Chotu reads it back: "Ramu, 100 rupees on credit. Is that correct?" Nothing is saved until you say yes.' },
  { n: '3', title: 'Track it', text: 'Every customer has a running balance, a calendar of what was given and paid back, and a full history.' },
];

const FEATURES = [
  { icon: '🗣️', title: '13 Indian languages', text: 'Speak naturally. Numbers like "dhai sau" (250) or "paanch sau" (500) are understood.' },
  { icon: '✅', title: 'Always asks first', text: 'Every entry is read back and confirmed, so a misheard word never becomes a wrong balance.' },
  { icon: '↩️', title: 'Undo any entry', text: 'Made a mistake? Remove a single entry. The balance corrects itself and the history stays honest.' },
  { icon: '💬', title: 'Ask your khata', text: '"Total udhaar kitna hai?" or "Who owes the most?" Chotu answers from your own numbers only.' },
  { icon: '📅', title: 'Calendar and history', text: 'See when each udhaar was given and when each payment came back, customer by customer.' },
  { icon: '🔒', title: 'Your own private khata', text: 'Sign in with Google. Every shop gets its own ledger that no one else can see.' },
];

export default function Landing() {
  return (
    <div className="landing">
      <header className="lp-nav">
        <Link href="/" className="lp-brand">
          <img src="/icons/icon-192.png" alt="" width="36" height="36" />
          <span>Chotu Khata</span>
        </Link>
        <Link href="/login" className="lp-nav-link">
          Sign in
        </Link>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-text">
          <p className="lp-eyebrow">Voice udhaar ledger for kirana shops</p>
          <h1>Say it. It is in your khata.</h1>
          <p className="lp-lead">
            Stop writing udhaar in a notebook. Tell Chotu <strong>&ldquo;Ramu ke 100 rupaye udhaar&rdquo;</strong> in your own language and it
            records it, keeps every customer&apos;s balance, and reminds you who still owes you.
          </p>
          <HomeCta />
          <p className="lp-fine">Free to use. Works on any phone. Installs like an app, no Play Store needed.</p>
        </div>

        <div className="lp-phone" aria-hidden="true">
          <div className="lp-phone-top">
            <small>Total due</small>
            <strong>₹2,450</strong>
          </div>
          <div className="lp-bubble you">&ldquo;Ramu ke sau rupaye udhaar&rdquo;</div>
          <div className="lp-bubble chotu">
            Ramu, 100 rupees on credit.
            <br />
            Is that correct?
            <div className="lp-bubble-actions">
              <span className="yes">Yes, save</span>
              <span>No</span>
            </div>
          </div>
          <div className="lp-row">
            <span className="lp-av">R</span>
            <span className="grow">Ramu</span>
            <b>₹600</b>
          </div>
          <div className="lp-row">
            <span className="lp-av b">S</span>
            <span className="grow">Sharma</span>
            <b>₹900</b>
          </div>
        </div>
      </section>

      <section className="lp-section">
        <h2>How it works</h2>
        <div className="lp-steps">
          {STEPS.map((s) => (
            <div key={s.n} className="lp-card">
              <span className="lp-step">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-section alt">
        <h2>Made for the way shops really work</h2>
        <div className="lp-grid">
          {FEATURES.map((f) => (
            <div key={f.title} className="lp-card">
              <span className="lp-icon" aria-hidden="true">
                {f.icon}
              </span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-section">
        <h2>Speaks your language</h2>
        <p className="lp-center">Talk in the language you talk to your customers in.</p>
        <ul className="lp-langs">
          {LANGUAGES.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>

      <section className="lp-section alt" id="install">
        <h2>Put it on your phone</h2>
        <p className="lp-center">Chotu installs like a normal app: its own icon, full screen, no browser bar.</p>
        <div className="lp-steps two">
          <div className="lp-card">
            <h3>Android (Chrome)</h3>
            <ol>
              <li>Open this page in Chrome.</li>
              <li>
                Tap <b>Install the app</b> above, or the menu (⋮) then <b>Install app</b>.
              </li>
              <li>Open Chotu Khata from your home screen.</li>
            </ol>
          </div>
          <div className="lp-card">
            <h3>iPhone (Safari)</h3>
            <ol>
              <li>Open this page in Safari.</li>
              <li>
                Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.
              </li>
              <li>Open Chotu Khata from your home screen.</li>
            </ol>
          </div>
        </div>
      </section>

      <section className="lp-final">
        <h2>Ready to retire the notebook?</h2>
        <HomeCta size="small" />
      </section>

      <footer className="lp-footer">
        <span>Chotu Khata</span>
        <span>Made for kirana shopkeepers</span>
      </footer>
    </div>
  );
}
