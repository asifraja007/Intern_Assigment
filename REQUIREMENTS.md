# Assignment requirement audit

Audit updated on 2026-12-19 from the supplied textual brief. The referenced Credex PDF was not available in the workspace or attachments, so this checklist does not claim PDF-specific verification.

## Completed and verified locally

- [x] Anonymous manual multi-workload calculation, browser persistence, and deterministic TypeScript cost engine.
- [x] Six provider catalogues, model/context validation, quality tiers, long-context rates, exclusive cache/batch/commitment paths, routing as a separate alternative, and savings reconciliation.
- [x] JWT/bcrypt account routes, HTTP-only same-site session cookie, same-origin write checks, workload ownership filters, and private calculation history routes.
- [x] Strict request schemas and byte-bounded JSON parsing for server writes.
- [x] AI intake validation and response parsing have unit coverage; unknown model IDs and context overflow are rejected.
- [x] MongoDB Mongoose models are present for `User`, `Workload`, `CalculationHistory`, `Report`, `Lead`, `PriceAlert`, `ConsultationRequest`, `AIUsage`, `DailyAIBudget`, and `RateLimit`, with timestamps and relevant index definitions.
- [x] GitHub Actions workflow running install, lint, typecheck, tests, and build.
- [x] `npm run lint`, `npm run typecheck`, and `npm test`: 30 passing tests; one isolated MongoDB integration test is correctly skipped without an explicit test database URI.

## Implemented but unverified

- [ ] MongoDB indexes, public report writes/reads, persistent rate limiting, and atomic AI budget reservations against a reachable Atlas database. The configured URI currently receives an Atlas authentication failure, so no user records were touched.
- [ ] OpenAI structured-output intake against a configured API key. Provider parsing is unit-tested but no paid request was made.
- [ ] Resend acceptance/delivery against a verified sender; the application stores an honest `not_configured` or `failed` status instead of claiming delivery.
- [ ] AI draft review and confirmation UI, persistent MongoDB rate limits and atomic daily budget protection, public report privacy and sharing, consultation requests, and delivery status end-to-end.
- [ ] Dynamic public OG rendering and report metadata against a running local server.
- [ ] Account/workload/history integration against an explicitly isolated disposable MongoDB database.

## Partially completed

- [~] Premium UI: polished responsive calculator, results, loading/errors, dark mode, and review state exist. Searchable model selection, provider logos, collapsible cards, sliders, toast system, and skeleton loaders are not complete.
- [~] Lead capture: persistence, deduplication, rate limiting, consultation, alert preference storage, and delivery status exist in code. Queue-backed email retries, automated price monitoring and alert delivery, and a delivery webhook are not implemented.
- [~] Automated testing: 30 meaningful unit tests and one isolated integration suite exist. Route-level report/lead/budget mocks and Playwright end-to-end coverage are still missing.
- [~] Documentation: mandatory documents and CI exist, with MongoDB/runtime docs updated. Final screenshots, live deployment evidence, assignment PDF comparison, and personal reflection evidence remain pending.

## Requires external configuration

- [ ] `MONGODB_URI`: correct Atlas database credentials and network access; the current configured credentials were rejected by Atlas.
- [ ] `OPENAI_API_KEY`: enables live AI workload extraction.
- [ ] `RESEND_API_KEY` and `RESEND_FROM_EMAIL`: enables transactional report email.
- [ ] `NEXT_PUBLIC_APP_URL`: required for deployed absolute report links and metadata.
- [ ] `MONGODB_INTEGRATION_TEST_URI`: disposable isolated database only, for the optional destructive integration test.

## Requires genuine human input or evidence

- [ ] The assignment PDF and any PDF-only acceptance criteria.
- [ ] Customer interviews/conversation notes, personal retrospective reflections, recorded demo, public deployment, and authorised submission.
- [ ] Real Lighthouse run, visual inspection/screenshots at 360/390/768/1024/1440px, and any live benchmark or email-delivery claim.
- [ ] Live pricing and model availability recheck immediately before deployment; provider catalogues are dated snapshots.

## Safety notes

- Existing MongoDB credentials and records were not edited or deleted.
- The historic `supabase/migrations` directory remains in place as reference but no runtime route imports Supabase.
- A public report never includes a workload name, raw intake description, email address, company, job role, user ID, or authentication data.
