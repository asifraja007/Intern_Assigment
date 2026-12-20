# Deployment guide

TokenTrim is prepared for a Node.js 20.19+ Next.js deployment such as Vercel. Do not deploy until the items below are configured and verified.

## Required server variables

Set these in the deployment host’s encrypted environment-variable settings, never in `NEXT_PUBLIC_*` variables:

- `MONGODB_URI` — reachable Atlas URI with valid database credentials.
- `JWT_SECRET` — at least 32 random bytes of secret material.

Set these for the associated functionality:

- `GROQ_API_KEY` for AI-assisted extraction. The server fixes the model to `openai/gpt-oss-20b`; do not add this key to a `NEXT_PUBLIC_` variable.
- `RESEND_API_KEY` and `RESEND_FROM_EMAIL` for transactional report delivery.
- `NEXT_PUBLIC_APP_URL` to the final canonical `https://` origin for absolute metadata and email links.

Do not set `MONGODB_INTEGRATION_TEST_URI` in production.

## Pre-deployment checks

1. Confirm the Atlas database user/password and network-access policy using a read-only connection test. The local configured URI must authenticate before deployment.
2. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.
3. Verify no `.env` file is tracked: `git check-ignore backend/.env` must identify an ignore rule.
4. Verify that a saved public report shows only model keys, traffic values, task/quality, and derived costs.
5. Use a Resend test recipient to verify accepted and failed delivery states. Do not treat `accepted` as inbox delivery.
6. Recheck pricing/model availability and update the dated catalogue before a later release.

## Post-deployment smoke test

At the deployed URL, without logging in: manually calculate a workload, refresh to confirm local persistence, save a public report, open it in a private browser, copy/share its link, and verify that it excludes private data. Then verify login, ownership isolation using an isolated account, AI failure fallback without a key, and a configured email report using a permitted test recipient.

The app keeps its calculator available if optional AI/email services are absent. Database-backed save/account actions must return an honest error; they must never report a simulated success.
