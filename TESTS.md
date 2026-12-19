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
| `tests/auth.test.ts` | Account request validation | Normalizes names/email and rejects unsafe password lengths and unexpected fields. |
| `tests/auth.test.ts` | Same-origin enforcement | Rejects cross-origin account mutations before database access. |
| `tests/auth.test.ts` | Protected workloads | Returns 401 for anonymous workload requests. |
| `tests/intake.test.ts` | Valid extraction | Accepts a strict, context-compatible structured workload. |
| `tests/intake.test.ts` | Unknown model | Rejects a model ID not in the controlled catalogue. |
| `tests/intake.test.ts` | Context overflow | Rejects model output outside selected context limits. |
| `tests/intake.test.ts` | Extra property | Rejects output with unexpected fields rather than quietly trusting it. |
| `tests/auth.integration.test.ts` | Mongo-backed account flow | With a real `MONGODB_URI` in `backend/.env`, tests registration, duplicate/invalid registration, password login, logout cookie clearing, protected APIs, workload create/retrieve/edit/delete, history, and cross-user isolation. |

The always-runnable unit suite contains 17 tests across three files. Browser-level testing still needs to exercise the configured Supabase/Resend deployment and capture accessible mobile evidence before submission.

The MongoDB integration suite is skipped when `MONGODB_URI` is empty. A skipped suite is not evidence that database operations passed; configure a reachable test database before claiming the integration checks as verified.
