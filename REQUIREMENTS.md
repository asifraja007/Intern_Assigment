# Submission audit
Unchecked means both implementation and verification pending unless evidence is recorded. Check only after verification.

## Current evidence and known gaps
- Requirements and roadmap are drafted in this file and `DEVELOPMENT_PLAN.md`. Release date is unknown, so the deadline and six genuine development days are not yet established.
- Landing page, draft catalogue, prototype cost engine and an unexecuted SQL migration exist. `npm run lint`, `npm run typecheck` and the production build have succeeded locally. The engine and catalogue are not ready to serve results: task tiers and some limits are preliminary, provider caching rules are incomplete, and real database behavior is untested.
- `tests/engine.test.ts` provides initial engine coverage. The required AI validation tests and end-to-end checks remain missing.
- Repository has no commits. Five distinct genuine commit days and six factual daily entries are mandatory. Interviews, screenshots, a real video, public deployment, public repository, Lighthouse measurements and the final submission are pending. Do not fabricate evidence or publish without authorization.

## Acceptance
- [ ] All six MVP features work end to end.
- [ ] At least six providers are supported.
- [ ] Model pricing is current and officially sourced.
- [ ] Multiple workloads work.
- [ ] Form state persists after refresh.
- [ ] AI intake works with schema validation.
- [ ] Manual fallback works without AI.
- [ ] Cost calculations are deterministic.
- [ ] Savings are not double-counted.
- [ ] Quality tiers are supported by sources.
- [ ] Results dashboard works on mobile and desktop.
- [ ] Database storage works.
- [ ] Transactional email works.
- [ ] Rate limiting works.
- [ ] Daily AI spending cannot exceed $5.
- [ ] Public report URLs work.
- [ ] Public reports contain no private lead information.
- [ ] Dynamic Open Graph images work.
- [ ] At least eight required automated tests pass.
- [ ] GitHub Actions checks are green.
- [ ] Production build succeeds.
- [ ] Required Lighthouse scores are achieved.
- [ ] All mandatory documentation files exist.
- [ ] Documentation word counts are satisfied.
- [ ] Three genuine customer conversations are documented.
- [ ] Six honest build-log entries exist.
- [ ] Meaningful commits exist on at least five distinct days.
- [ ] README contains three real screenshots.
- [ ] Demo video link works.
- [ ] Public GitHub repository is accessible.
- [ ] Live deployed application is accessible.
- [ ] No secrets are committed.
- [ ] Google Form submission materials are ready.


## Detailed gates
- [ ] Free cold visit → manual or AI input → instant results before email without login → save → share.
- [ ] OpenAI, Anthropic, Gemini, Mistral, DeepSeek and hosted open weights, flagship/middle/smallest where available. Document gaps.
- [ ] Named lines with add/delete/clone/reset/sample/edit, provider/model, monthly requests, input/output tokens, six task types, three quality thresholds, prefix and delay sliders with numeric entry. Validate ranges and model compatibility.
- [ ] JSON extraction marks supplied/inferred/missing fields. Require editable confirmation before math. Test invalid JSON/schema, injection, timeout and disabled API.
- [ ] Independent TypeScript engine compares per-task quality and context, input/output per million, cache write/read eligibility and hits, batch eligible fraction, justified easy routing split and fictional 20% commitment on list.
- [ ] Reprice after switch, compare exclusive paths, reconcile incremental chart with current minus optimal. Test zero spend.
- [ ] Display current, optimal, monthly and annual savings and percent. Each line shows change, costs, reason, assumptions and top three with tier, price and trade-offs. Include accessible comparisons, contribution, workload and projection charts.
- [ ] Above $1,000 monthly offer consultation. Below $50 or efficient offer price alerts. All users can edit, save, email and share.
- [ ] Email required only for lead submission. Optional company, role and spend band. Real storage, deduplication, delivery errors, transactional summary and link.
- [ ] Bound bodies, tokens and latency. Persistent IP limits on leads and AI. Atomic UTC daily worst-case reservation before calls, fail closed. Document failures.
- [ ] Random public URL, snapshot volumes/models/results only, no free text or lead fields. Test invalid IDs, dynamic savings preview, X tags and copy/share.
- [ ] Original responsive accessible UI, keyboard, light/dark, reduced motion, loading and errors. No builders/templates/private dependencies. Mobile deployed Lighthouse ≥85 performance, ≥90 accessibility and best practices.
- [ ] README.md intro 2–3 sentences, 3+ screenshots, video/live links, setup/env/deploy and five Decisions.
- [ ] ARCHITECTURE.md diagram, flow, stack rationale, bounded latency/cost and 10k reports/day.
- [ ] BUILD_LOG.md six exact daily entries including genuine zero days. Compare git log dates against release window.
- [ ] RETRO.md five 150–400 word answers covering bug, reversal, broken prompt, AI use/error and five reasoned self-ratings.
- [ ] TESTS.md each file, purpose, expectation and command. ≥8 passing including ≥5 engine with overlap and ≥2 AI validation. Target 20+.
- [ ] .github/workflows/ci.yml on main pushes and PRs runs install, lint, typecheck, tests and build. Latest green.
- [ ] PRICING_SOURCES.md exact dated official rows including cache and batch. MODEL_TIERS.md evidence per task/model and judgment. PROMPTS.md full prompts/schema, examples, rationale and failures.
- [ ] GTM.md 300–700 words on persona, trigger/search, communities, organic 100 in 30 days, exclusive channel and week-one targets.
- [ ] UNIT_ECONOMICS.md 300–700 words on contract, margin, CAC/channel, funnel, break-even and $1M ARR in 18 months.
- [ ] CUSTOMER_CONVERSATIONS.md three real 10–15 min interviews, 150–300 words each with identity/role/stage/spend, three quotes, surprise and change.
- [ ] LANDING_COPY.md headline ≤10 words, subhead ≤25, CTA, labelled mock proof and five FAQs including storage and accuracy.
- [ ] METRICS.md 200–500 words on North Star, three drivers, first instrumentation and pivot threshold.
- [ ] Verify public repository and deployment anonymously before one authorised Google Form response. Missing items, fake interviews or late delivery risk rejection.
