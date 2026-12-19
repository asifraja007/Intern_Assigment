import { describe, expect, it } from 'vitest'
import { extractStructuredOutput, validateIntake } from '../src/lib/intake'

const validLine = {
  name: 'Support routing',
  model: 'anthropic:claude-sonnet-5-5',
  requests: 40_000,
  input: 1_500,
  output: 200,
  task: 'Classification & extraction',
  quality: 'Good enough is fine',
  prefix: 40,
  delay: 25,
  inferred: ['input', 'output'],
  missing: [],
}

describe('AI intake validation', () => {
  it('accepts a strict, calculator-compatible extracted workload', () => {
    expect(validateIntake({ lines: [validLine] })).toEqual({ lines: [validLine] })
  })

  it('rejects a model identifier not in the controlled catalogue', () => {
    expect(() => validateIntake({ lines: [{ ...validLine, model: 'unknown:imaginary-model' }] })).toThrow()
  })

  it('rejects extracted token counts that exceed the selected model context', () => {
    expect(() => validateIntake({ lines: [{ ...validLine, input: 999_999, output: 100_000 }] })).toThrow()
  })

  it('rejects extra properties instead of quietly trusting provider output', () => {
    expect(() => validateIntake({ lines: [{ ...validLine, surprise: 'untrusted value' }] })).toThrow()
  })

  it('rejects missing markers that are not also disclosed as inferred', () => {
    expect(() => validateIntake({ lines: [{ ...validLine, missing: ['requests'] }] })).toThrow()
  })

  it('reads structured text from either supported Responses API shape', () => {
    expect(extractStructuredOutput({ output_text: '{"lines":[]}' })).toBe('{"lines":[]}')
    expect(extractStructuredOutput({ output: [{ content: [{ type: 'output_text', text: '{"lines":[]}' }] }] })).toBe('{"lines":[]}')
  })

  it('fails closed when the provider omits structured output text', () => {
    expect(() => extractStructuredOutput({ output: [{ content: [] }] })).toThrow()
  })
})
