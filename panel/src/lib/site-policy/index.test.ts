import { describe, expect, it } from 'vitest'
import { EntryInput, buildLivePolicy, isValidPattern } from './index'
// The extension's own parser: the panel must serve exactly what it accepts.
import { parseLivePolicy } from '../../../../extension/core/policy/site-policy'
import type { PolicyEntry } from '@/types/database'

const entry = (over: Partial<PolicyEntry>): PolicyEntry => ({
  id: 'x', host: 'www.reddit.com', blocked: false, max_grade: null, daily_cap: null, min_spacing_seconds: null,
  note: null, created_by: 'a@b.c', created_at: '', updated_at: '', ...over,
})

describe('site policy', () => {
  it('validates host patterns like the extension', () => {
    for (const ok of ['www.reddit.com', '*.example.org', 'forum.example.co.uk']) expect(isValidPattern(ok)).toBe(true)
    for (const bad of ['*', 'com', 'https://x.com', 'a*.b.com', '*.com.', 'www.reddit.com/r/x', '']) expect(isValidPattern(bad)).toBe(false)
  })
  it('admin input cannot ask for more than the release allows', () => {
    expect(EntryInput.safeParse({ host: 'www.reddit.com', max_grade: 2, reason: 'test' }).success).toBe(false)
    expect(EntryInput.safeParse({ host: 'www.reddit.com', daily_cap: -1, reason: 'test' }).success).toBe(false)
    expect(EntryInput.safeParse({ host: 'www.reddit.com', blocked: true, reason: '' }).success).toBe(false)
    expect(EntryInput.parse({ host: ' WWW.Reddit.com ', blocked: true, reason: 'spam reports' }).host).toBe('www.reddit.com')
  })
  it('serves a document the extension accepts', () => {
    const doc = buildLivePolicy(
      [entry({ host: '*.example.org', blocked: true, note: 'scam forum' }), entry({ max_grade: 0, daily_cap: 2, min_spacing_seconds: 3600 })],
      7,
      new Date('2026-11-30T12:00:00Z'),
    )
    expect(doc).toEqual({
      version: 7,
      issuedAt: '2026-11-30T12:00:00.000Z',
      rules: [
        { host: '*.example.org', blocked: true, note: 'scam forum' },
        { host: 'www.reddit.com', maxGrade: 0, dailyCap: 2, minSpacingSeconds: 3600 },
      ],
      recommended: [],
    })
    expect(parseLivePolicy(doc)).not.toBeNull()
    expect(parseLivePolicy(buildLivePolicy([], 0, new Date()))).not.toBeNull()
  })
  it('never emits a grade above the release maximum, even from a bad row', () => {
    const doc = buildLivePolicy([entry({ max_grade: 2 })], 1, new Date())
    expect(doc.rules[0]!.maxGrade).toBe(1)
  })
})
