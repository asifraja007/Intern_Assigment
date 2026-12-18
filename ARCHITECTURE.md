# Architecture (working draft)

TokenTrim is an early foundation, not yet an end-to-end application. The diagram describes the intended system; only the landing page, a draft model catalogue, deterministic engine prototypes, and an unexecuted database migration currently exist.

```mermaid
flowchart LR
  User[Visitor] --> Form[Manual workload form]
  User --> Intake[Optional plain-English intake]
  Intake --> API[Intake route: validate, limit, reserve budget]
  API --> LLM[LLM provider: structured output]
  LLM --> Review[Editable review]
  Review --> Form
  Form --> Engine[Deterministic cost engine]
  Catalog[Versioned prices and quality evidence] --> Engine
  Engine --> Results[Results without email or login]
  Results -->|Optional save| ReportAPI[Report route]
  ReportAPI --> DB[(Supabase Postgres)]
  Results -->|Optional email| LeadAPI[Lead route]
  LeadAPI --> DB
  LeadAPI --> Mail[Transactional email provider]
  DB --> Public[Public snapshot and OG image]
```

## Design and data flow

Next.js and TypeScript keep the UI and server routes in one understandable project; React supports the interactive form, and PostgreSQL can perform atomic budget reservations. Local CSS and fonts keep the initial page lightweight. AI is restricted to parsing: validate a description, reserve its maximum possible cost in durable storage, call the provider with bounded input/output and a timeout, validate the JSON, and ask the visitor to review it before calculation. If any part fails, manual input remains available.

The engine should validate workload lines, choose eligible models using sourced task-specific tiers and context limits, reprice the selected configuration, and compare compatible discounts without double counting. The current draft engine is not yet verified against those requirements. Rates and rules need versioned snapshots so saved reports remain interpretable after price changes. Public snapshots must allowlist only models, volumes, and derived results; raw descriptions and lead details remain private.

## Security and operating limits

The existing migration proposes private rate windows, row-level security, and an atomic UTC daily budget reservation capped at 5,000,000 microdollars ($5). It has not been applied or tested. Before enabling AI, a route must reserve a conservative maximum for each attempt, fail closed when storage is unavailable, bound request bytes and response tokens, avoid retries without a new reservation, and never refund ambiguous timeouts. Trusted proxy IP handling, retention, and abuse tests are still required. Credentials stay server-side.

## Scaling to 10,000 reports per day

Keep the deterministic engine stateless, cache versioned catalogue data, index report IDs and time-based cleanup queries, and load-test database connections and atomic budget contention. A queue with idempotent delivery can decouple email and report generation; instrument latency, failures, and reservation usage before adding infrastructure. Database backups, retention, and regional data policies require explicit decisions before launch.
