import { describe, expect, it } from 'vitest'
import { navCountFor } from './counts'
import type { NavSummary } from './summary'

const summary = (drafts: number, signals: number): NavSummary => ({ counts: { drafts, signals }, ai: { provider: 'claude', hasKey: false }, integrations: {} })

describe('navCountFor', () => {
  it('shows nothing while loading, when it could not be read, at 0, or for pages without a count', () => {
    expect(navCountFor('/actions', undefined)).toBeNull()
    expect(navCountFor('/actions', null)).toBeNull()
    expect(navCountFor('/actions', summary(0, 0))).toBeNull()
    expect(navCountFor('/channels', summary(3, 3))).toBeNull()
  })
  it('names what each number counts; only drafts ask for attention', () => {
    expect(navCountFor('/actions', summary(1, 0))).toEqual({ value: 1, hint: '1 draft waits for your approval', attention: true })
    expect(navCountFor('/signals', summary(0, 2))).toEqual({ value: 2, hint: '2 scanned discussions' })
  })
})
