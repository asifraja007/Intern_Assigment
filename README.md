# TokenTrim AI

TokenTrim AI is a privacy-conscious LLM cost calculator for engineers and founders who need to revisit an existing model choice. It turns one or more workloads into an editable, deterministic estimate of model-fit, caching, batch, routing, and fictional committed-capacity opportunities before asking for an email address.

## Product status

The manual calculator, local persistence, deterministic results, AI-review workflow, MongoDB report/lead persistence, public report route, and Open Graph image are implemented. AI intake, cloud storage, and email remain deliberately unavailable when their server environment variables or database credentials are not configured; the manual calculator continues to work without them.

The screenshots below were captured from the locally verified build and document the implemented interface; they are not evidence of deployment. Replace them with the same views on the public URL before submission. A recorded demo must also reflect the deployed app.

![Desktop calculator and result](./public/screenshots/home-desktop.png)

![Mobile calculator and result](./public/screenshots/home-mobile.png)

![Desktop result view](./public/screenshots/results-desktop.png)

- Live URL: pending authorised deployment
- Demo video: pending recording

## Quick start

Use Node.js 20.19 or newer.

```bash
npm install
npm run dev
```

The app and its API run together on `http://localhost:5000`. MongoDB accounts and cloud workload sync need the Atlas URI in `backend/.env`; without it, the guest calculator and existing browser-local storage continue to work. Validate before deployment with:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Accounts and MongoDB

The existing Next.js App Router is also the backend: `/api/auth`, `/api/workloads`, `/api/history`, `/api/reports`, `/api/leads`, `/api/consultations`, and `/api/price-alerts` are route handlers. This keeps one server and one startup command instead of adding a second Express process. MongoDB is used for accounts, saved workloads, private calculation history, immutable public-report snapshots, leads, consultations, price alerts, persistent rate limits, and AI budget reservations.

1. Copy your MongoDB Atlas connection URI from **Connect → Drivers**.
2. Open `backend/.env` and paste the URI after `MONGODB_URI=`. The file is local and ignored by Git.
3. Ensure your Atlas database user is allowed to connect from your IP address (or deployment network) in **Network Access**.
4. Run `npm run dev`. The startup script generates and stores a random `JWT_SECRET` in `backend/.env` if it is blank, then starts the app. Mongoose uses `model_meterline` as the database name and creates its collections and indexes as needed.

The template is [`backend/.env.example`](./backend/.env.example). No database credentials or connection URI are needed in frontend code. The session cookie is HTTP-only, same-site, and secure in production. API writes permit the app origin and only the explicit CORS origins you configure; authentication, leads, consultations, alerts, and AI intake use MongoDB-backed IP rate limits. AI intake also reserves a conservative worst-case amount of the UTC daily $5 cap atomically before contacting the provider. Production starts require a configured `JWT_SECRET`; only local development auto-generates and persists one.

MongoDB success and sanitized connection failures are logged in the terminal without printing credentials. If the URI is absent or invalid, account APIs return a setup/connection error rather than simulating a successful database response; guest calculation remains available.

Deploy to Vercel or another Next.js host, configure the MongoDB, JWT, Groq, and Resend secrets in server environment settings, then set `NEXT_PUBLIC_APP_URL` to the deployed origin. The retained `supabase/migrations` directory is historical reference only and is not a runtime dependency. Never place JWT, MongoDB, or provider secrets in a `NEXT_PUBLIC_` variable.

## Environment

The startup server reads `backend/.env` (see the account setup above). Use its example as the authoritative local configuration template. The root `.env.example` is provided for hosts that inject Next.js environment variables directly.

| Variable | Required for | Notes |
| --- | --- | --- |
| `MONGODB_URI` | Accounts and saved workloads/history | Paste your Atlas URI in `backend/.env`; MongoDB credentials remain server-only. |
| `JWT_SECRET` | Production sessions | Generated and persisted for local development; set a strong secret in the production environment. |
| `PORT` | Local server | Defaults to `5000`; the Next.js frontend and API share this port. |
| `NODE_ENV` | Runtime mode | `development` locally; set to `production` when deployed. |
| `GROQ_API_KEY` | Plain-English intake | Server-only. Uses Groq Chat Completions with the fixed `openai/gpt-oss-20b` model, strict JSON schema output, a 5/hour/IP limit, 5,000-character input cap, 12-second timeout, 2,000-output-token cap, and $5/day reservation. |
| `RESEND_API_KEY` | Transactional report email | Server-only. |
| `RESEND_FROM_EMAIL` | Transactional report email | A verified sender. |
| `NEXT_PUBLIC_APP_URL` | Email report links | Public deployed origin, no trailing slash. |
| `CORS_ALLOWED_ORIGINS` | Cross-origin API access | Comma-separated exact frontend origins, including scheme and optional port. Do not use `*` because authenticated requests use credentials. |
| `ALLOWED_DEV_ORIGINS` | Next.js development server | Comma-separated hostnames only (no scheme or port) for a tunnel or remote dev host. |
| `MONGODB_INTEGRATION_TEST_URI` | Optional database integration test | Must point to an isolated disposable database; tests never use the normal application URI. |

## Groq setup

1. Create a Groq API key in the [Groq Console](https://console.groq.com/keys).
2. In the local server-only file [`backend/.env`](./backend/.env), set `GROQ_API_KEY=` to that key. Do not put it in a `NEXT_PUBLIC_` variable or any client code.
3. Restart `npm run dev` after changing the file, then submit a plain-English workload and review the editable draft before selecting **Confirm and calculate**.

The intake route calls `https://api.groq.com/openai/v1/chat/completions` with Groq's strict JSON-schema mode and the fixed `openai/gpt-oss-20b` model. If the key is absent, Groq rate-limits the request, or the returned draft is invalid, the calculator reports a clear error and the manual form remains available. This repository does not include a real-key API test.

## Resend report-email setup

1. In Resend, verify the sender domain and create a sending-only API key restricted to that domain.
2. In the server-only [`backend/.env`](./backend/.env), set `RESEND_API_KEY=` and set `RESEND_FROM_EMAIL=` to a verified sender, for example `TokenTrim <reports@example.com>`.
3. Restart `npm run dev`. The report-email form stores the lead first, then asks Resend to accept one idempotent email request.

With either setting absent or blank, the route returns an honest `not_configured` response and the UI explains that transactional email is unavailable. An `accepted` status means only that Resend accepted the request; it is not proof of inbox delivery. Test delivery with a permitted recipient before relying on it in production.

## Decisions

1. **AI parses; typed code calculates.** A model may help translate a description into editable fields, but all prices, eligibility, and savings math stay deterministic and testable.
2. **Savings paths are exclusive.** Cache, batch, and commitment all discount list-price tokens, so the engine uses the best compatible path instead of stacking the same dollar more than once.
3. **No account before value.** Workloads persist only in browser storage while a visitor calculates. Saving is an explicit later action.
4. **Public reports are intentionally sparse.** The database snapshot excludes email, company, raw description, and workload name; it contains only model keys, volumes, and derived amounts.
5. **Fail closed for paid AI.** MongoDB records persistent IP limits and atomic UTC-day worst-case reservations before a Groq call. If storage, validation, or the provider fails, the UI directs the visitor to manual input.
6. **Accounts are optional.** Visitors can continue as guests with existing local storage. Signed-in users explicitly sync calculator workloads to MongoDB and save calculations to private account history.

## Limits to validate before launch

Pricing and model availability are snapshots, not a promise that provider terms stay fixed. Recheck `PRICING_SOURCES.md`, run workload-specific quality evaluations, configure a reachable MongoDB Atlas database and verified Resend sender, and perform the live report/email path before presenting this as a launch-ready service.
