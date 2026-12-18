# Model tier method

The six entries in every catalogue row follow this fixed order: chat, classification/extraction, summarisation, code generation, RAG/Q&A, and agentic/multi-step. `F` means frontier, `G` means general, `E` means economy, and `—` means the tool will not recommend the model for that task. A visitor’s selected quality bar acts as an eligibility ceiling: “must stay frontier” accepts only `F`; “good enough is fine” accepts `F` or `G`; “cheapest that works” accepts `F`, `G`, or `E`.

These are decision rules for producing a conservative comparison, not quality guarantees. Each row’s `evidence` field links directly to the provider model documentation and the table below records how that evidence was interpreted. Provider claims, leaderboards, and benchmark scores are signals; a customer must evaluate candidate models with their language, retrieval corpus, policies, tool calls, and acceptance tests before routing production traffic.

| Provider/model set | Source used for placement | Placement judgment |
| --- | --- | --- |
| OpenAI: GPT-6.3 Astra, GPT-6.2 Sol, GPT-6 Luna | [OpenAI model catalogue](https://developers.openai.com/api/docs/models) | The provider identifies Astra as the flagship for hardest projects, Sol as the price/performance option, and Luna as cost-sensitive/high-volume. Astra is `F`; Sol is `G` for routine text tasks and `F` for code/RAG/agents; Luna is `E`. |
| Anthropic: Claude Fable 5.2, Sonnet 5.5, Haiku 5.5 | [Claude models and pricing](https://platform.claude.com/docs/en/about-claude/pricing) | The source describes Fable for demanding reasoning/long-horizon work and Haiku for high-volume classification, extraction, and routing. Fable is `F`; Sonnet is `G` for ordinary text and `F` for code/RAG/agents; Haiku is `E`. |
| Google: Gemini 3.1 Pro Preview, 3 Flash Preview, 3.1 Flash-Lite | [Gemini model documentation](https://aistudio.google.com/docs/models) | Pro is treated as `F`, Flash as `G`, and Flash-Lite as `E`. Preview/legacy availability is explicitly disclosed in catalogue notes; these placements need recheck before a production choice. |
| Mistral: Large 4, Small 4, 5 Nano | [Mistral model documentation](https://docs.mistral.ai/models) | Large is the highest selected capability (`F`), Small is general (`G`), and Nano is economy (`E`). This is a provider-positioning judgment; do not infer parity with another vendor’s F tier. |
| DeepSeek: V4 Pro, Flash | [DeepSeek model details](https://api-docs.deepseek.com/quick_start/pricing/) | Pro is `F`; Flash is `G` for chat/code/RAG and `E` for classification/summarisation. The official current catalogue has two text models, so no invented mid-tier is added. |
| Groq: GPT-OSS 120B, Qwen 3.8 27B, GPT-OSS 20B | [Groq supported models](https://console.groq.com/docs/models) and [Qwen 3.8 model card](https://console.groq.com/docs/model/qwen/qwen3.8-27b) | 120B is `G`; 20B is `E`; the Qwen preview is `G` in catalogue logic until independently evaluated. Do not interpret hosted open-weight labels as a quality guarantee. |

## Recommendation guardrails

- Context and output limits are checked before tier eligibility.
- The report shows the top three eligible alternatives, not a single unexplained winner.
- A lower per-token price does not override a stricter quality selection.
- The chart reports the chosen exclusive cost path. A routing pilot is shown separately and never added to headline savings.
- “F”, “G”, and “E” are prompts to run an evaluation, not replacements for one.
