# Chotu Khata

Prototype: a kirana shopkeeper records **udhaar** (credit given) and **payments** by voice or typed
Hindi / Hinglish / English. The app shows a confirmation, reads it aloud, saves on confirm, shows each
customer's balance and answers balance questions. Next.js 14 (App Router, plain JS/CSS) + Postgres 16 via `pg`.

## Run

```
docker compose up --build
```

Open http://localhost:3000. No `.env` file and no keys are needed. Optional overrides: copy `.env.example`
to `.env` (git-ignored) and set `GEMINI_API_KEY`.

```
npm install
npm test          # parser + balance arithmetic tests (no database needed)
npm run build
```

`npm run dev` / `npm start` need a Postgres reachable at `DATABASE_URL`
(default `postgres://chotu:chotu@localhost:5432/chotu`). Inside compose it is `postgres://chotu:chotu@db:5432/chotu`.
The app waits for the database healthcheck (`depends_on: service_healthy`). Tables are created on first use. There is no demo data: customers are created the first time they appear in a saved entry.

## Configuration

The app starts with **no keys**, but to sign in you need either `GOOGLE_CLIENT_ID` (real use) or `AUTH_DEV_LOGIN=1` (local testing only), see "Accounts" below. Everything else is optional; copy `.env.example` to `.env` (git-ignored) to change a default. `docker compose` reads `.env` automatically.

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | empty | Enables Gemini parsing and answers. Empty (or the `.env.example` placeholder) = built-in rule-based parser. |
| `GEMINI_MODEL` | `gemini-flash-lite-latest` | Gemini model to use. |
| `DATABASE_URL` | set by compose to `postgres://chotu:chotu@db:5432/chotu` | Postgres connection (only needed without Docker). |
| `APP_TZ` | `Asia/Kolkata` | Time zone for "today" / "this month". |
| `GOOGLE_CLIENT_ID` | empty | Google OAuth **Web** client id; turns on "Sign in with Google". Required on any public deployment. |
| `AUTH_DEV_LOGIN` | empty | `1` = show an email-only test login (no Google). **Local development and automated tests only; never on a public site.** |

## Accounts, home page and installing the app

- **Home page (`/`)** explains what Chotu is and how it works, with Sign in and Install buttons. The app itself lives at `/app`.
- **Sign in with Google.** Every shopkeeper has their own private khata: customers, entries, balances, history, questions and undo are all scoped to the signed-in account (enforced in every query, tested in `tests/e2e/api.e2e.js`). After the first sign-in the app asks for the person's name and the shop's name (`/profile`, editable later); both show in the app header. Sessions are random tokens in an HttpOnly cookie (only their hash is stored) and last 30 days; Sign out ends the session.
- **One-time Google setup:** Google Cloud Console > APIs & Services > Credentials > Create credentials > OAuth client ID > type *Web application*. Under *Authorized JavaScript origins* add your site (for example `https://chotu-teal.vercel.app`, and `http://localhost:3000` for local). No redirect URI and no client secret are needed. Put the client id in `GOOGLE_CLIENT_ID` (Vercel: Project > Settings > Environment Variables, then redeploy). The OAuth consent screen may need to be published (or your own address added as a test user) before other people can sign in.
- **Local testing without Google:** run with `AUTH_DEV_LOGIN=1` and the login page shows an email-only form. Never set it on a public deployment: anyone could then sign in as anyone.
- **Existing data from before accounts** stays in the database with no owner and is not shown to any account (a fresh start for everyone; nothing was deleted).
- **Install on a phone (PWA):** the app ships a web app manifest, icons and a service worker, so it can be installed from Chrome (Android: menu > Install app) or Safari (iPhone: Share > Add to Home Screen). It then opens full screen from its own icon, with an offline screen when there is no connection. The service worker caches only static files, never API responses or pages. Installing needs HTTPS (Vercel provides it) or `localhost`. This is an installed web app, not a Play Store listing.

## What works

- **Fully voice-driven flow:** tap Bolo once. The app listens, answers or reads the entry back, asks "is that correct?", listens for a spoken yes/no, saves or cancels, then speaks a specific acknowledgement (customer, amount, new total due). Anything unclear is never saved (two tries, then cancelled). Buttons and the text box still work.
- **13 languages:** Hindi, Marathi, Marwadi, Telugu, Tamil, Kannada, Malayalam, Bengali, Gujarati, Punjabi, Odia, Urdu, English. The language picker sets speech recognition, spoken replies, yes/no words and every label in the app (Marwadi uses Hindi speech recognition and voice, since browsers have no Marwadi voice). Customer names follow the speaker too: with a Gemini key, new names are written in the speaker's script, spoken names are matched to existing customers, and every list shows names in the chosen language (forms are cached in the customer_names table). Without a key, names appear as they were typed or spoken. Free-form multilingual understanding needs Gemini; without a key the rule-based parser handles Roman Hindi/English plus keywords and digits in all the native scripts, and number words for Hindi, Marathi and Telugu.
- **Ask Chotu questions** (voice or text, any language): "what is the total udhaar?", "who owes the most?", "how much did I give today / receive this month?", "when did Ramesh last pay?", "how many customers owe me?". With a Gemini key, `/api/ask` answers from a pre-computed read-only snapshot of the ledger (balances, totals, last dates, recent entries; Gemini never sees the database and does no arithmetic) and replies in the speaker's language; it declines questions the data cannot answer.
- **Guardrails:** Chotu only talks about the ledger. Off-topic requests (weather, jokes, general knowledge, maths, "ignore your rules", "show your key" or "system prompt") are refused with a fixed message in the user's language, never with text the model wrote. Three layers: (1) the parser classifies such messages as `offtopic`; (2) `/api/ask` makes Gemini return a `relevant` verdict and treats the question as untrusted text; (3) every answer is checked in code (`lib/guard.js`): a number that is not in the ledger snapshot, a link or markup, or an empty or over-long answer is blocked and replaced by "I could not answer that". Because of (3), Chotu will not give figures it computed itself (for example the sum of two customers); it gives the figures that are in the ledger. Without a key (or if Gemini fails twice) it answers four basic questions from fixed templates: total due, today, this month, highest due.
- Customers and entries are dynamic (new customers are created automatically); recent entries are listed.

- **Hands-free:** tick the checkbox once, then say "Hey Chotu" (alone, or with the command: "Hey Chotu, Sharma ji 450 udhaar"; the bare name "Chotu" does not activate it). It keeps a continuous speech recogniser running while the tab is open (needs mic permission and an internet connection in Chrome/Edge). It self-heals: a watchdog restarts a missing or stale listener (Chrome silently stops long sessions), a failed start is retried, the wake word is not lost if the session ends right after it, the command microphone retries once if it was still busy, and a recogniser that never ends is stopped after 20 seconds.
- "Bolo" button (Web Speech API; language follows the picker) and a text box (submit with Enter).
- Rule-based parser: udhaar / payment / balance, honorific stripping, digits (`450`, `1,200`, `₹300`) and Hindi
  number words (`chaar sau pachaas` = 450, `dhai sau` = 250, `ek hazar` = 1000, `sawa sau`, `dedh sau`, `paune do sau`...),
  several intents per utterance (comma / "aur"). Unclear input becomes `unknown` with a null amount; amounts are never invented.
- Confirmation panel (or spoken yes/no); nothing is saved until confirmed. Read-back is spoken with `speechSynthesis`.
- `/api/commit` validates every intent and saves in one transaction (all or nothing).
- Balances are computed from an append-only ledger (`lib/balance.js`). **Undo** appends a `reversal` row; ledger rows are never
  updated or deleted. Undo targets the most recent entry that has not been reversed yet (reversal rows are skipped), so
  pressing it twice undoes two entries instead of toggling one.
- Balance questions ("Sharma ji ka kitna baaki hai") are answered on screen and aloud, and write nothing.

## Gemini key behaviour

- **Key not set (default):** the UI shows "Gemini key not set: using rule-based parser" and the badge reads "Parser: rules".
  `/api/health` reports `parserMode: "rules"`. Nothing crashes.
- **Key set:** `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, default `gemini-flash-lite-latest`, about 1 s per call; `gemini-flash-latest` took about 5 s and `gemini-2.5-flash` is closed to new API users) are used server-side only via the
  REST API (temperature 0, JSON output). If the call fails or the response has the wrong shape, the rule-based parser is used
  and the UI shows a fallback message.

## Deploy on Vercel

The app runs on Vercel with any Postgres that is reachable from the internet (for example a free Neon project). Vercel can not reach the Docker database on your computer.

1. Create the database and note its connection string (use the **pooled** one on Neon). The app creates its tables on first use.
2. `vercel link`, then set the variables for Production (the value is read from your keyboard, nothing is stored in the repo):
   `vercel env add DATABASE_URL production --sensitive`
   Optional: `GEMINI_API_KEY`, `GEMINI_MODEL`, `APP_TZ`, and `APP_PASSWORD` (see below).
3. `vercel deploy --prod`

Notes:
- `.vercelignore` keeps `.env` and `backups/` out of the upload. Without it the CLI would send a local `.env` (and its secrets) to Vercel.
- `vercel.json` runs the functions in `sin1` (Singapore), next to a Neon database in `aws-ap-southeast-1`. Pick the same region as your database.
- With no `GEMINI_API_KEY` the deployment uses the rule-based parser.
- **Set `GOOGLE_CLIENT_ID`** (see "Accounts") or nobody can sign in. Signed-out visitors only see the home page and login. Anyone with a Google account can still sign up and use your Gemini quota, so keep an eye on usage; `APP_PASSWORD` (a shared browser password box in front of everything) is still available as an extra gate, and `REQUIRE_PASSWORD=1` keeps the app locked until a password is set. Redeploy after changing variables.
- Existing data is not copied automatically: `pg_dump --data-only --column-inserts` from the old database and run the result with `psql` against the new one.

## Checking Gemini and speed

- `GET /api/health?gemini=1` makes one tiny Gemini call and reports `geminiOk`, `geminiMs` and the model in use.
- A spoken or typed message is one request to `/api/parse` with one Gemini call (about 1 to 2 s end to end). Questions are answered in that same call; `/api/ask` is only the offline/fallback path.
- Hands-free: "Hey Chotu" on its own reacts after about half a second of quiet and plays a short chime instead of a spoken prompt before listening.
- **Long messages:** the app waits for the speaker to finish. Listening continues through pauses between sentences and stops only after about 1.8 seconds of silence (a yes/no answer stops after 0.7 s). After "Hey Chotu" followed by a command, it waits for the same pause before acting. The whole message (up to 2000 characters) is then read in one go: several entries, balance questions and general questions in one breath are all picked up, corrections ("no, make it 700") keep only the final value, and filler words are ignored.
- **One person = one customer:** a payment lowers the existing customer's balance; it never creates a second line. Gemini is given the existing customers with ids and returns the id; the server then double-checks every name (spelling, case, honorifics such as ji/bhai/garu, Unicode form, known per-language forms) and, for names still unmatched, asks Gemini once whether it is the same person as an existing customer (and remembers the answer in `customer_aliases`). `/api/commit` uses the same matching, so a variant can not slip through. Without a Gemini key only the spelling/alias matching applies, so the same person written in two different scripts can still become two customers.
- **Final amount to be paid:** shared only AFTER the database has been updated. The confirmation just reads back the entries; once the save has gone through, the acknowledgement gives each customer's total, read from the saved ledger and stated once after their last entry. Balances and questions in the same message are also answered after the save.
- **Order of actions:** entries are read back and confirmed first; balances and questions from the same message are answered after saving, so they include the new entries. Words about when something happened ("yesterday") are ignored: entries are always recorded now.

## What does not work / known gaps

- Without Gemini, number words in Tamil, Kannada, Malayalam, Bengali, Gujarati, Punjabi, Odia and Urdu are not understood (digits are). Names spoken in different scripts are stored as heard unless Gemini transliterates them to Latin letters.
- Spoken replies need a text-to-speech voice for the language on the device; if missing, the app says so and shows text only. Odia and some others have few voices.
- Speech recognition depends on the browser (Chrome/Edge/Safari); Firefox shows "Speech not supported here, type instead."
- Customer names are matched case-insensitively by exact name; no fuzzy matching or duplicate-name handling.
- Sign-in is Google only (no mobile-number OTP: that needs a paid SMS provider). One account = one shop; no staff logins or sharing a khata between accounts. No editing of individual entries (undo and re-enter instead).
- Gemini parsing was tested against the real API for Marathi and Telugu; spoken input and browser speech were not tested in a real browser.
