import type { Model } from './types'

const checked = '2026-12-19'

/** Other provider catalogues. Where a provider does not publish a cache-write
 * price or a Batch API price, the matching field is intentionally absent. */
export const groupB: Model[] = [
  {
    id: 'mistral:mistral-large-4', name: 'Mistral Large 4', provider: 'Mistral',
    input: 0.7, output: 2.1, context: 256_000, maxOutput: 32_000,
    tiers: ['F', 'F', 'F', 'F', 'F', 'F'],
    source: 'https://docs.mistral.ai/inference/pricing', evidence: 'https://docs.mistral.ai/models/mistral-large-4', checked,
    note: 'Mistral publishes a cached-input price, but no cache-write policy is encoded until it is separately verified.'
  },
  {
    id: 'mistral:mistral-small-4', name: 'Mistral Small 4', provider: 'Mistral',
    input: 0.15, output: 0.6, context: 256_000, maxOutput: 32_000,
    tiers: ['G', 'G', 'G', 'G', 'G', 'G'],
    source: 'https://docs.mistral.ai/inference/pricing', evidence: 'https://docs.mistral.ai/models/mistral-small-4', checked,
    note: 'Mid-tier generalist; no batch or cache-write price is modelled without published evidence.'
  },
  {
    id: 'mistral:mistral-5-nano', name: 'Mistral 5 Nano', provider: 'Mistral',
    input: 0.105, output: 0.3, context: 128_000, maxOutput: 16_000,
    tiers: ['E', 'E', 'E', 'E', 'E', 'E'],
    source: 'https://docs.mistral.ai/inference/pricing', evidence: 'https://docs.mistral.ai/models/mistral-5-nano', checked,
    note: 'Smallest selected Mistral text model. Cache-write and batch data await separate verification.'
  },
  {
    id: 'deepseek:deepseek-v4-pro', name: 'DeepSeek V4 Pro', provider: 'DeepSeek',
    input: 1.32, output: 3.96, context: 1_000_000, maxOutput: 384_000,
    tiers: ['F', 'F', 'F', 'F', 'F', 'F'],
    source: 'https://api-docs.deepseek.com/quick_start/pricing/', evidence: 'https://api-docs.deepseek.com/quick_start/pricing/', checked,
    note: 'Peak price. DeepSeek off-peak rates are half this price. Current official catalogue exposes two text models, so a distinct mid-tier is not invented.'
  },
  {
    id: 'deepseek:deepseek-flash', name: 'DeepSeek Flash', provider: 'DeepSeek',
    input: 0.3, output: 1.2, context: 1_000_000, maxOutput: 384_000,
    tiers: ['G', 'E', 'E', 'G', 'G', 'G'],
    source: 'https://api-docs.deepseek.com/quick_start/pricing/', evidence: 'https://api-docs.deepseek.com/quick_start/pricing/', checked,
    note: 'Peak price. DeepSeek off-peak rates are half this price. Cache hits are published, but no cache-write policy is assumed.'
  },
  {
    id: 'groq:openai-gpt-oss-120b', name: 'GPT-OSS 120B on Groq', provider: 'Groq',
    input: 0.33, output: 0.71, context: 131_072, maxOutput: 65_536,
    tiers: ['G', 'G', 'G', 'G', 'G', 'G'],
    source: 'https://console.groq.com/docs/models', evidence: 'https://console.groq.com/docs/models', checked,
    note: 'Hosted open-weight model. Groq price is specific to its developer plan.'
  },
  {
    id: 'groq:qwen-3-8-27b', name: 'Qwen 3.8 27B on Groq', provider: 'Groq',
    input: 0.8, output: 4, context: 131_072, maxOutput: 16_384,
    tiers: ['G', 'G', 'G', 'G', 'G', 'G'],
    source: 'https://console.groq.com/docs/models', evidence: 'https://console.groq.com/docs/models', checked,
    note: 'Hosted open-weight model. More expensive than GPT-OSS on Groq; retained for quality-constrained comparison.'
  },
  {
    id: 'groq:openai-gpt-oss-20b', name: 'GPT-OSS 20B on Groq', provider: 'Groq',
    input: 0.17, output: 0.36, context: 131_072, maxOutput: 65_536,
    tiers: ['E', 'E', 'E', 'E', 'E', 'E'],
    source: 'https://console.groq.com/docs/models', evidence: 'https://console.groq.com/docs/models', checked,
    note: 'Hosted open-weight, high-throughput option. Prompt caching is not estimated without a current published write policy.'
  }
]
