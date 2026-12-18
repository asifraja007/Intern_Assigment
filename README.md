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

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Validate before deployment with:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Deploy to Vercel or another Next.js host, set the environment variables below in its server settings, apply the SQL migration in `supabase/migrations`, then set `NEXT_PUBLIC_APP_URL` to the deployed origin. Never place service-role or provider secrets in a `NEXT_PUBLIC_` variable.

## Environment

Copy `.env.example` to `.env.local` and configure only the integrations you will use.

| Variable | Required for | Notes |
| --- | --- | --- |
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

## Limits to validate before launch

Pricing and model availability are snapshots, not a promise that provider terms stay fixed. Recheck `PRICING_SOURCES.md`, run workload-specific quality evaluations, execute the migration against a real Supabase project, configure a verified Resend sender, and perform the live report/email path before presenting this as a launch-ready service.
