# Pricing research — draft, not release-ready

The catalogue in `src/lib/pricing` is a research draft, checked against the provider pages below on 2026-12-19. It must not be used in production calculations until every model ID, current availability, context and output limit, standard and long-context price, caching eligibility/write/read/storage charge, and batch price has been independently reconciled with the linked documentation. Quality labels are preliminary judgments, not benchmark-certified recommendations. Recheck during the actual submission week. In particular, Gemini explicit cache storage fees are not represented in the prototype engine, and DeepSeek peak/off-peak pricing needs a user-selectable or explicitly disclosed assumption.

Prices below are USD per million text tokens. Rows record the rates currently in the draft catalogue, not an assurance that they remain current.

## OpenAI

Official source: https://developers.openai.com/api/docs/pricing — checked 2026-12-19. Model documentation: https://developers.openai.com/api/docs/models.

- GPT-6.3 Astra: input $8 / output $40; 30-minute cache write $10 / read $0.40; batch input $4 / output $20. Above 272K input: $16 / $60; cache write $20 / read $0.80; batch $8 / $30.
- GPT-6.2 Sol: input $2 / output $10; cache write $2.50 / read $0.10; batch $1 / $5. Above 272K input: $4 / $15; cache write $5 / read $0.20; batch $2 / $7.50.
- GPT-6 Luna: input $0.10 / output $0.50; cache write $0.125 / read $0.01; batch $0.05 / $0.25. Above 272K input: $0.20 / $0.75; cache write $0.25 / read $0.02; batch $0.10 / $0.375.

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

Cache-write and batch conditions are not yet encoded or verified.

## DeepSeek

Official source: https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-19. The two current models listed do not provide three distinct tiers. The draft uses peak rates; off-peak rates are half these values.

- DeepSeek V4 Pro: peak cache-miss input $1.32 / output $3.96; cache-hit input $0.044.
- DeepSeek Flash: peak cache-miss input $0.30 / output $1.20; cache-hit input $0.006.

Cache-write and batch conditions are not yet encoded or verified.

## Groq hosted open weights

Official source: https://console.groq.com/docs/models — checked 2026-12-19. Provider rates, availability, and model status can change; the provider page and search index returned different rates, so the live page must be rechecked before release.

- GPT-OSS 120B: input $0.33 / output $0.71.
- Qwen 3.8 27B: input $0.80 / output $4; listed as a preview.
- GPT-OSS 20B: input $0.17 / output $0.36.

Cache-write and batch conditions are not yet encoded or verified. Do not substitute an enterprise-only model with unlisted prices merely to fill a tier.
