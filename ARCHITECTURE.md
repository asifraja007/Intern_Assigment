# Architecture

TokenTrim uses Next.js App Router and TypeScript so the interactive browser calculator and the security-sensitive server routes stay in one typed project. The calculator is local-first: a visitor can complete its core value loop without an account, remote provider key, or database. MongoDB is the only runtime datastore; Resend is an optional server-only delivery provider.

```mermaid
flowchart LR
  V[Visitor] --> M[Manual workload editor]
  V --> D[Plain-English description]
  D --> I[/api/intake]
  I --> G[IP limit + daily budget reservation]
  G --> L[LLM structured output]
  L --> Z[Strict JSON + workload schema]
  Z --> M
  M --> P[Browser localStorage]
  M --> E[Deterministic TypeScript engine]
  C[Versioned catalogue and tier evidence] --> E
  E --> R[Results dashboard]
  R --> S[/api/reports]
  S --> DB[(MongoDB Atlas)]
  R --> LE[/api/leads]
  LE --> DB
  LE --> EM[Resend]
  DB --> U[/report/:id]
  U --> OG[Dynamic Open Graph image]
```

## Data flow

1. The visitor adds workload lines manually or submits a bounded plain-English description.
2. `POST /api/intake` rate-limits a hashed IP in MongoDB, atomically reserves a conservative maximum amount of UTC-day AI spend, makes one timeout-bounded structured-output call, then validates the result with strict Zod schemas. The browser presents inferred and missing fields for editing, and does not calculate until the visitor confirms the draft. Any failure leaves manual entry available.
3. The browser calls `analyse` directly for a preview. Saving calls the same engine on the server, so the browser never supplies monetary totals. The engine validates all rows, selects only models that meet task tier and context constraints, quotes alternatives, and chooses one mutually exclusive discount path. It never calls an LLM or accepts provider output as pricing data.
4. Saving creates an immutable MongoDB report snapshot with a 192-bit random public ID, pricing/rules versions, model keys, traffic data, and derived costs. Workload names, email, company, job role, user IDs, and raw AI input are omitted.
5. The public page reads only snapshots: model keys, volumes, task/quality codes, recommendation, and derived monetary figures. Email, company, raw input, and workload names never enter the public snapshot.

## Stack rationale

- **Next.js 16 + React 19:** server routes, dynamic metadata/image generation, and an interactive client component in one deployable application.
- **TypeScript + Zod:** types make model/rate data explicit; runtime schemas protect form input and model-generated JSON.
- **Local CSS:** a small custom interface is lighter and easier to audit than a dashboard template.
- **MongoDB Atlas + Mongoose:** reuses one serverless-safe connection promise; schema indexes enforce unique users, report public IDs, email/report lead requests, alert subscriptions, and day budget records.
- **Resend HTTP API:** no client library or secret exposure is required for a single transactional summary email.

## MongoDB collections

- `users`, `workloads`, and `calculation_histories` preserve the existing authenticated-account flow and enforce user ownership in every query.
- `reports` stores immutable, public-safe calculation snapshots keyed by a cryptographically random `publicId`.
- `leads`, `consultation_requests`, and `price_alerts` hold opt-in contact data separately from public report documents; compound unique indexes prevent duplicate requests.
- `rate_limits`, `daily_ai_budgets`, and `ai_usage` provide durable abuse controls and an audit trail for AI budget reservations. The budget has one unique document per UTC day.

## Bounded cost and latency

The only paid AI route rejects descriptions over 5,000 characters and 24 KiB of JSON, limits a hashed IP to five attempts per hour, reserves its conservative model-specific worst-case amount from a $5 UTC-day MongoDB document, caps output at 2,000 tokens, and cancels the network call after 12 seconds. It does not retry ambiguous failures or refund a reservation that might have reached the provider. Budget/rate-limit storage failures fail closed. Lead and price-alert submission are also bounded to five/IP/hour. The deterministic engine has no network dependency.

## Scaling to 10,000 reports/day

Cache the immutable, dated catalogue per deployment and keep the engine stateless. Public reads use the indexed `publicId` field; add a short-lived edge cache for public report pages and Open Graph images. The current delivery status is recorded in MongoDB; move delivery to an idempotent queue before scaling email volume. MongoDB TTL cleans rate-limit windows, while an operations job should define retention for AI usage and report records. Add observability for reservation rejection, provider latency, schema failures, and report creation, then load test concurrent budget reservations. Before serving multiple regions, decide data residency, retention, backup, and secret rotation policy.
