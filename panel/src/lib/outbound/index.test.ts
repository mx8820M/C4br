import { describe, expect, it } from 'vitest'
import { SitesInput, batches, toRecommended } from './index'
import { buildLivePolicy } from '@/lib/site-policy'
// The extension's own parser: what the panel serves must be exactly what it accepts.
import { parseLivePolicy } from '../../../../extension/core/policy/site-policy'
import type { Destination } from '@/types/database'

const dest = (over: Partial<Destination>): Destination => ({
  id: 'd', name: 'r/SaaS', kind: 'community', host: 'www.reddit.com', url: null, notes: null, rules_summary: null,
  tested_by: null, tested_at: null, active: true, created_at: '', updated_at: '', ...over,
})

describe('saved sites', () => {
  it('takes hostnames only, and splits them into prompts of at most 20', () => {
    expect(SitesInput.safeParse({ hosts: ['www.reddit.com'] }).success).toBe(true)
    expect(SitesInput.safeParse({ hosts: ['https://www.reddit.com/r/x'] }).success).toBe(false)
    const hosts = Array.from({ length: 45 }, (_, i) => `s${i}.example.org`)
    expect(batches(hosts).map((b) => b.length)).toEqual([20, 20, 5])
  })
})

describe('recommended destinations in the live list', () => {
  it('publishes active destinations only, in the shape the extension parses', () => {
    const rec = toRecommended([
      dest({ name: 'r/SaaS', rules_summary: 'Self-promotion on Saturdays only' }),
      dest({ id: 'e', name: 'Old forum', host: 'old.example.org', active: false }),
      dest({ id: 'f', name: 'Indie list', kind: 'directory', host: 'list.example.org', notes: 'n' }),
    ])
    expect(rec).toEqual([
      { host: 'list.example.org', name: 'Indie list', kind: 'directory', note: 'n' },
      { host: 'www.reddit.com', name: 'r/SaaS', kind: 'community', note: 'Self-promotion on Saturdays only' },
    ])
    const live = parseLivePolicy(JSON.parse(JSON.stringify(buildLivePolicy([], 3, new Date('2026-12-01T00:00:00Z'), rec))))
    expect(live?.recommended).toHaveLength(2)
  })

  it('publishes kinds the extension does not know as "other", so the list still parses', () => {
    const rec = toRecommended([
      dest({ name: 'X', kind: 'social_media', host: 'x.com' }),
      dest({ id: 'g', name: 'An accelerator', kind: 'startup_program', host: 'apply.example.org' }),
    ])
    expect(rec.map((r) => r.kind)).toEqual(['other', 'other'])
    const live = parseLivePolicy(JSON.parse(JSON.stringify(buildLivePolicy([], 4, new Date('2026-12-01T00:00:00Z'), rec))))
    expect(live?.recommended).toHaveLength(2)
  })
})
