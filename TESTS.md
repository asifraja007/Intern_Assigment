# Automated tests

Run `npm test`. `tests/engine.test.ts` checks per-token arithmetic, workload aggregation, cache read/write assumptions, batch eligibility, contribution reconciliation, zero spend, and rejection of negative values. These are foundation tests, not proof that all pricing, model recommendations, or discount combinations are correct. AI schema validation, persistence, public privacy, rate limiting, and end-to-end journeys remain to be implemented and tested.
