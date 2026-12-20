# Automated tests

Run all tests with `npm test`. Static checks are `npm run lint`, `npm run typecheck`, and `npm run build`.

| File | Test | Expectation |
| --- | --- | --- |
| `tests/engine.test.ts` | Input/output arithmetic | Charges token volume at per-million rates. |
| `tests/engine.test.ts` | Workload aggregation | Independent rows aggregate current cost and savings. |
| `tests/engine.test.ts` | Cache estimate | Uses the defined prefix, read, and write assumptions. |
| `tests/engine.test.ts` | Batch eligibility | Discounts only the delay-tolerant request share. |
| `tests/engine.test.ts` | Contribution reconciliation | Selected contribution values sum to total saving; discounts are not double-counted. |
| `tests/engine.test.ts` | Zero volume | Returns zero percent rather than dividing by zero. |
| `tests/engine.test.ts` | Negative values | Rejects invalid requests/tokens. |
| `tests/engine.test.ts` | Routing alternative | Keeps routing separate from selected savings and preserves reconciliation. |
| `tests/engine.test.ts` | Long-context threshold | Switches to the published long-context rates only above the threshold. |
| `tests/engine.test.ts` | Cache minimum | Does not claim caching below the provider minimum reusable prefix. |
| `tests/engine.test.ts` | Unsupported batch | Does not invent a batch reduction for models without a published batch rate. |
| `tests/engine.test.ts` | Integer/model validation | Rejects unknown models and decimal token/request values. |
| `tests/engine.test.ts` | Context/output validation | Rejects total-context and maximum-output overflows. |
| `tests/engine.test.ts` | Non-increasing selection | Does not select an eligible plan above the current list baseline. |
| `tests/engine.test.ts` | Zero-token finite math | Keeps all totals finite for zero-token input/output workloads. |
| `tests/engine.test.ts` | Batch fraction | Applies a batch reduction only to the delayed fraction. |
| `tests/engine.test.ts` | Annual projection | Calculates annual saving as twelve times monthly saving. |
| `tests/auth.test.ts` | Account request validation | Normalizes names/email and rejects unsafe password lengths and unexpected fields. |
| `tests/auth.test.ts` | Same-origin enforcement | Rejects cross-origin account mutations before database access. |
| `tests/auth.test.ts` | Protected workloads | Returns 401 for anonymous workload requests. |
| `tests/intake.test.ts` | Valid extraction | Accepts a strict, context-compatible structured workload. |
| `tests/intake.test.ts` | Unknown model | Rejects a model ID not in the controlled catalogue. |
| `tests/intake.test.ts` | Context overflow | Rejects model output outside selected context limits. |
| `tests/intake.test.ts` | Extra property | Rejects output with unexpected fields rather than quietly trusting it. |
| `tests/intake.test.ts` | Missing-field disclosure | Requires any field marked missing to be visibly inferred too. |
| `tests/intake.test.ts` | Groq response parsing | Extracts text from a mocked structured Groq Chat Completions response. |
| `tests/intake.test.ts` | Missing provider JSON | Fails closed when a response has no structured text. |
| `tests/intake-route.test.ts` | Groq request and fallbacks | Mocks Groq success, missing-key, rate-limit, and malformed-response paths; asserts the server-only endpoint, fixed model, strict schema, and manual fallbacks. |
| `tests/leads-route.test.ts` | Resend report-email flow | Mocks missing configuration, provider acceptance, and rejection without sending real email; asserts server-only credentials, idempotency, and persisted status changes. |
| `tests/auth.integration.test.ts` | Mongo-backed account flow | With an explicit isolated `MONGODB_INTEGRATION_TEST_URI`, tests registration, duplicate/invalid registration, password login, logout cookie clearing, protected APIs, workload create/retrieve/edit/delete, history, and cross-user isolation. |
| `tests/e2e/calculator.spec.ts` | Anonymous multi-workload flow | Calculates without an account, adds a workload, and retains a browser-local edit after reload. |
| `tests/e2e/calculator.spec.ts` | AI failure fallback | Simulates an unavailable intake endpoint and verifies that the manual calculator remains visible. |

The unit suite has 30 tests across the engine, auth, and intake validation files. The MongoDB integration test runs when an explicit isolated test URI is configured; GitHub Actions supplies one through its disposable MongoDB service. It does not use `backend/.env`'s normal application URI.

The Playwright suite covers desktop and mobile Chromium projects, including a delayed-storage initialization regression and login error/guest navigation. On 2026-12-19, all eight browser cases passed against a fresh local test server. All 31 unit and integration tests passed against a disposable MongoDB container. Browser-level report persistence and configured email still need a reachable application database and a Resend test sender.
