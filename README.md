# TokenTrim AI

TokenTrim AI is a privacy-conscious LLM cost calculator for engineers and founders who need to revisit an existing model choice. It turns one or more workloads into an editable, deterministic estimate of model-fit, caching, batch, routing, and fictional committed-capacity opportunities before asking for an email address.

## Product status

The manual calculator, local persistence, deterministic results, plain-English intake route, report storage integration, transactional-email integration, public report route, and Open Graph image are implemented. AI intake, storage, and email are deliberately unavailable until the server environment variables below are configured; the manual calculator continues to work without them.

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

The existing Next.js App Router is also the backend: `/api/auth`, `/api/workloads`, and `/api/history` are same-origin route handlers. This keeps one server and one startup command instead of adding a second Express process. MongoDB is used for accounts, saved workloads, and private calculation history; existing public reports and leads continue to use their configured Supabase integration.

1. Copy your MongoDB Atlas connection URI from **Connect → Drivers**.
2. Open `backend/.env` and paste the URI after `MONGODB_URI=`. The file is local and ignored by Git.
3. Ensure your Atlas database user is allowed to connect from your IP address (or deployment network) in **Network Access**.
4. Run `npm run dev`. The startup script generates and stores a random `JWT_SECRET` in `backend/.env` if it is blank, then starts the app. Mongoose uses `model_meterline` as the database name and creates its collections and indexes as needed.

The template is [`backend/.env.example`](./backend/.env.example). No database credentials or connection URI are needed in frontend code. The session cookie is HTTP-only, same-site, and secure in production. API writes enforce same-origin requests; authentication and workload/history endpoints apply request validation and rate limits. Rate-limit counters are process-local, so use a shared limiter before deploying multiple server instances. Production starts require a configured `JWT_SECRET`; only local development auto-generates and persists one.

MongoDB success and sanitized connection failures are logged in the terminal without printing credentials. If the URI is absent or invalid, account APIs return a setup/connection error rather than simulating a successful database response; guest calculation remains available.

Deploy to Vercel or another Next.js host, configure the MongoDB and JWT secrets in server environment settings, apply the SQL migration in `supabase/migrations` for the existing report/lead integrations, then set `NEXT_PUBLIC_APP_URL` to the deployed origin. Never place service-role, JWT, MongoDB, or provider secrets in a `NEXT_PUBLIC_` variable.

## Environment

The authentication server reads `backend/.env` (see the account setup above). Copy the root `.env.example` to `.env.local` only if you are configuring the existing optional integrations:

| Variable | Required for | Notes |
| --- | --- | --- |
| `MONGODB_URI` | Accounts and saved workloads/history | Paste your Atlas URI in `backend/.env`; MongoDB credentials remain server-only. |
| `JWT_SECRET` | Production sessions | Generated and persisted for local development; set a strong secret in the production environment. |
| `PORT` | Local server | Defaults to `5000`; the Next.js frontend and API share this port. |
| `NODE_ENV` | Runtime mode | `development` locally; set to `production` when deployed. |
| `OPENAI_API_KEY` | Plain-English intake | Server-only. The route has a 5/hour/IP limit, 5,000-character input cap, 12-second timeout, 2,000 output-token cap, and $5/day reservation. |
| `INTAKE_MODEL` | Optional intake-model override | Defaults to `gpt-4.1-mini`; choose a structured-output capable model available to your account. |
| `SUPABASE_URL` | Saved reports, leads, durable AI budget | Project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Saved reports, leads, durable AI budget | Server-only; bypasses RLS for routes after server validation. |
| `RESEND_API_KEY` | Transactional report email | Server-only. |
| `RESEND_FROM_EMAIL` | Transactional report email | A verified sender. |
| `NEXT_PUBLIC_APP_URL` | Email report links | Public deployed origin, no trailing slash. |

## Decisions

1. **AI parses; typed code calculates.** A model may help translate a description into editable fields, but all prices, eligibility, and savings math stay deterministic and testable.
2. **Savings paths are exclusive.** Cache, batch, and commitment all discount list-price tokens, so the engine uses the best compatible path instead of stacking the same dollar more than once.
3. **No account before value.** Workloads persist only in browser storage while a visitor calculates. Saving is an explicit later action.
4. **Public reports are intentionally sparse.** The database snapshot excludes email, company, raw description, and workload name; it contains only model keys, volumes, and derived amounts.
5. **Fail closed for paid AI.** A durable SQL reservation is used when Supabase is configured; local development has the same in-memory ceiling. If a reservation, validation, or provider call fails, the UI directs the visitor to manual input.
6. **Accounts are optional.** Visitors can continue as guests with existing local storage. Signed-in users explicitly sync calculator workloads to MongoDB and save calculations to private account history.

## Limits to validate before launch

Pricing and model availability are snapshots, not a promise that provider terms stay fixed. Recheck `PRICING_SOURCES.md`, run workload-specific quality evaluations, execute the migration against a real Supabase project, configure a verified Resend sender, and perform the live report/email path before presenting this as a launch-ready service.
