import { describe, expect, it } from 'vitest'
import { accountsState, aiOf } from './connections'

describe('the connected AI', () => {
  it('names the provider and says whether its key is saved, never the key', () => {
    const ai = aiOf({ ai_provider: 'openrouter', openrouter_api_key: 'enc:secret' })
    expect(ai).toEqual({ provider: 'openrouter', hasKey: true })
    expect(JSON.stringify(ai)).not.toContain('secret')
  })
  it('falls back to Claude, and does not count another provider’s key', () => {
    expect(aiOf({ ai_provider: 'something-new', openai_api_key: 'x' })).toEqual({ provider: 'claude', hasKey: false })
    expect(aiOf(null)).toEqual({ provider: 'claude', hasKey: false })
  })
})

describe('accountsState', () => {
  it('asks for a new sign-in only when no account works', () => {
    expect(accountsState([])).toBe('off')
    expect(accountsState(['disconnected'])).toBe('reconnect')
    expect(accountsState(['disconnected', 'running'])).toBe('connected')
    expect(accountsState(['errored'])).toBe('connected')
  })
})
