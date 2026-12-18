# Architecture

TokenTrim uses Next.js App Router and TypeScript so the interactive browser calculator and the security-sensitive server routes stay in one typed project. The calculator is local-first: a visitor can complete its core value loop without an account, remote provider key, or database. Supabase and Resend are optional deployment integrations, configured only in server environment variables.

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
  S --> DB[(Supabase)]
  R --> LE[/api/leads]
  LE --> DB
  LE --> EM[Resend]
  DB --> U[/report/:id]
  U --> OG[Dynamic Open Graph image]
```

## Data flow

1. The visitor adds workload lines manually or submits a bounded plain-English description.
2. `POST /api/intake` rate-limits an IP, atomically reserves a conservative maximum amount of daily AI spend when Supabase is configured, makes one timeout-bounded structured-output call, then validates the result with strict Zod schemas. The output returns to the editable form with inferred fields flagged. Any failure returns an error and leaves manual entry available.
3. The browser calls `analyse` directly. The engine validates all rows, selects only models that meet the task tier and context constraints, quotes model alternatives, and chooses one mutually exclusive discount path. It never calls an LLM or accepts provider output as pricing data.
4. Saving posts the validated lines to the server. The server reruns the engine rather than trusting browser totals, sends an allowlisted snapshot to the Supabase RPC, and returns a UUID URL.
5. The public page reads only snapshots: model keys, volumes, task/quality codes, recommendation, and derived monetary figures. Email, company, raw input, and workload names never enter the public snapshot.

## Stack rationale

- **Next.js 16 + React 19:** server routes, dynamic metadata/image generation, and an interactive client component in one deployable application.
- **TypeScript + Zod:** types make model/rate data explicit; runtime schemas protect form input and model-generated JSON.
- **Local CSS:** a small custom interface is lighter and easier to audit than a dashboard template.
- **Supabase Postgres:** its migration encodes schema validation, deny-by-default RLS, IP limits, and atomic daily budget reservation close to the data.
- **Resend HTTP API:** no client library or secret exposure is required for a single transactional summary email.

## Bounded cost and latency

The only paid AI route rejects descriptions over 5,000 characters, limits an IP to five attempts per hour, reserves 25,000 microdollars per attempt from a $5 UTC-day budget, caps output at 2,000 tokens, and cancels the network call after 12 seconds. It does not retry ambiguous failures or refund a reservation that might have reached the provider. With Supabase unavailable, production should fail closed; the current in-memory limiter is only a safe local-development fallback. Lead submission is also bounded to five/IP/hour. The deterministic engine has no network dependency.

## Scaling to 10,000 reports/day

Cache the immutable, dated catalogue per deployment and keep the engine stateless. Move report persistence and public reads behind indexed `report_id` queries; add a short-lived edge cache for public report pages and Open Graph images. Put email delivery in an idempotent queue with a delivery status rather than executing it inline. Partition or routinely clean rate-limit windows and AI-usage data, add observability for reservation rejection, provider latency, schema failures, and report creation, then load test concurrent budget reservations. Before serving multiple regions, decide data residency, retention, backup, and secret rotation policy.
