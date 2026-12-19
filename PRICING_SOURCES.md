# Pricing source snapshot

The catalogue in `src/lib/pricing` is a dated pricing snapshot, checked against the linked official provider pages on 2026-12-19. Every input/output/cache/batch rate that is modelled below is USD per million text tokens and is traced to its provider price page. The calculator exposes the check date beside each model and saved reports record the pricing version; providers can change prices and availability, so this file must be rechecked before a later deployment.

Where a provider does not publish a compatible cache-write or batch price, that lever is intentionally unavailable rather than estimated. Gemini context-cache storage is not included because it is a duration charge the form cannot infer. DeepSeek uses the disclosed peak rate; its off-peak pricing is called out rather than silently mixed into a monthly estimate. Quality eligibility is documented separately in `MODEL_TIERS.md` and should be validated using each customer’s own evaluation set.

Prices below are USD per million text tokens. Rows record the versioned catalogue used by the calculator, not an assurance that the provider will keep the same rate or availability after the check date.

## OpenAI

Official source: https://developers.openai.com/api/docs/pricing — checked 2026-12-19. Model documentation: https://developers.openai.com/api/docs/models.

- GPT-6.3 Astra: input $8 / output $40; 30-minute cache write $10 / read $0.40; batch input $4 / output $20. Above 272K input: $16 / $60; cache write $20 / read $0.80; batch $8 / $30.
- GPT-6.2 Sol: input $2 / output $10; cache write $2.50 / read $0.10; batch $1 / $5. Above 272K input: $4 / $15; cache write $5 / read $0.20; batch $2 / $7.50.
- GPT-6 Luna: input $0.10 / output $0.50; cache write $0.125 / read $0.01; batch $0.05 / $0.25. Above 272K input: $0.20 / $0.75; cache write $0.25 / read $0.02; batch $0.10 / $0.375.
- GPT-6 Luna is the optional structured-output intake model and a calculator recommendation: input $0.10 / output $0.50. Its conservative maximum-request reservation uses these standard rates. The model page records Responses API and structured-output support; if the configured intake model changes, its pricing must be added to the reservation map before it can run.

## Anthropic

Official sources: https://platform.claude.com/docs/en/about-claude/pricing and https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-19. Five-minute writes are shown.

- Claude Fable 5.2: input $8 / output $40; cache write $10 / read $0.20; batch $4 / $20.
- Claude Sonnet 5.5: input $2 / output $10; cache write $2.50 / read $0.10; batch $1 / $5.
- Claude Haiku 5.5: input $0.10 / output $0.50; cache write $0.125 / read $0.01; batch $0.05 / $0.25. Above 100K input: $0.50 / $2.50; write $0.625 / read $0.05; batch $0.25 / $1.25.

## Google Gemini

Official source: https://aistudio.google.com/docs/pricing — checked 2026-12-19. Explicit cache storage is billed separately; its duration cannot be inferred from the current form. Preview availability and model limits require another check.

- Gemini 3.1 Pro Preview: input $2 / output $12 at up to 200K input; above 200K $4 / $18. Batch $1 / $6 and $2 / $9 respectively. Cache read $0.20 or $0.40 plus storage.
- Gemini 3 Flash Preview: input $0.50 / output $3; batch $0.25 / $1.50; cache read $0.05 plus storage. This is a legacy preview, and current availability needs review.
- Gemini 3.1 Flash-Lite: input $0.25 / output $1.50; batch $0.125 / $0.75; cache read $0.025 plus storage.

## Mistral

Official source: https://docs.mistral.ai/inference/pricing — checked 2026-12-19.

- Mistral Large 4: input $0.70 / output $2.10; cached input $0.07.
- Mistral Small 4: input $0.15 / output $0.60; no cached-input rate listed on the page checked.
- Mistral 5 Nano: input $0.105 / output $0.30; cached input $0.0125.

No compatible cache-write or batch policy is represented for these models, so the calculator does not claim either lever.

## DeepSeek

Official source: https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-19. The two current models listed do not provide three distinct tiers. The calculator uses the disclosed peak rate; off-peak rates are half these values.

- DeepSeek V4 Pro: peak cache-miss input $1.32 / output $3.96; cache-hit input $0.044.
- DeepSeek Flash: peak cache-miss input $0.30 / output $1.20; cache-hit input $0.006.

DeepSeek cache-hit rates are published, but no cache-write/batch strategy is modelled because the request form cannot establish compatible cache behaviour.

## Groq hosted open weights

Official source: https://console.groq.com/docs/models — checked 2026-12-19. Provider rates, availability, and model status can change; the provider page and search index returned different rates, so the live page must be rechecked before release.

- GPT-OSS 120B: input $0.33 / output $0.71.
- Qwen 3.8 27B: input $0.80 / output $4; listed as a preview.
- GPT-OSS 20B: input $0.17 / output $0.36.

No compatible cache-write or batch strategy is modelled. Do not substitute an enterprise-only model with unlisted prices merely to fill a tier.
