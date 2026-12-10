import { describe, expect, it } from 'vitest'
import { THREAD_TEXT_DAYS, threadCutoff } from './index'

describe('retention', () => {
  it('thread text is kept exactly 30 days', () => {
    expect(THREAD_TEXT_DAYS).toBe(30)
    expect(threadCutoff(new Date('2026-12-31T00:00:00Z'))).toBe('2026-12-01T00:00:00.000Z')
  })
})
