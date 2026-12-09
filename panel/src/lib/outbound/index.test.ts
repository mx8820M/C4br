import { describe, expect, it } from 'vitest'
import { ChannelInput, DecisionInput, ProposalInput, SitesInput, batches, hostOf, toRecommended, toUserRules } from './index'
import { buildLivePolicy } from '@/lib/site-policy'
// The extension's own parsers: what the panel sends must be exactly what it accepts.
import { UserRuleSchema, effectiveRule, parseLivePolicy, BundledPolicySchema } from '../../../../extension/core/policy/site-policy'
import bundledJson from '../../../../extension/site-policy.json'
import type { Destination } from '@/types/database'

const dest = (over: Partial<Destination>): Destination => ({
  id: 'd', name: 'r/SaaS', kind: 'community', host: 'www.reddit.com', url: null, notes: null, rules_summary: null,
  tested_by: null, tested_at: null, active: true, created_at: '', updated_at: '', ...over,
})

describe('outbound inputs', () => {
  it('channels need a real hostname, and an address on that hostname', () => {
    expect(ChannelInput.safeParse({ name: 'r/SaaS', host: 'www.reddit.com', url: 'https://www.reddit.com/r/SaaS' }).success).toBe(true)
    expect(ChannelInput.safeParse({ name: 'x', host: 'evil.com/?q=reddit.com' }).success).toBe(false)
    expect(ChannelInput.safeParse({ name: 'x', host: 'www.reddit.com', url: 'https://evil.com/r/SaaS' }).success).toBe(false)
    expect(ChannelInput.safeParse({ name: 'x', host: 'www.reddit.com', url: 'http://www.reddit.com/r/SaaS' }).success).toBe(false)
    expect(ChannelInput.safeParse({ name: 'x', host: '*.example.org', url: 'https://forum.example.org/c/1' }).success).toBe(true)
    expect(ChannelInput.safeParse({ name: 'x', host: 'www.reddit.com', daily_cap: -1 }).success).toBe(false)
    expect(ChannelInput.safeParse({ name: 'x', host: 'www.reddit.com', user_id: 'someone-else' }).success).toBe(false)
  })
  it('proposals and decisions are bounded', () => {
    expect(ProposalInput.safeParse({ kind: 'add_site', host: 'forum.example.org' }).success).toBe(true)
    expect(ProposalInput.safeParse({ kind: 'add_site', host: 'forum.example.org', status: 'approved' }).success).toBe(false)
    expect(DecisionInput.safeParse({ status: 'pending' }).success).toBe(false)
    expect(SitesInput.safeParse({ hosts: ['www.reddit.com', 'not a host'] }).success).toBe(false)
  })
  it('hostOf only reads https addresses', () => {
    expect(hostOf('https://WWW.Reddit.com/r/x')).toBe('www.reddit.com')
    expect(hostOf('javascript:alert(1)')).toBeNull()
    expect(hostOf('http://www.reddit.com')).toBeNull()
  })
})

describe('caps for the extension', () => {
  it('only channels with a cap make a rule; the strictest value wins per hostname', () => {
    const rules = toUserRules([
      { host: 'www.reddit.com', daily_cap: 5, min_spacing_seconds: 600 },
      { host: 'www.reddit.com', daily_cap: 2, min_spacing_seconds: 60 },
      { host: 'forum.example.org', daily_cap: null, min_spacing_seconds: null },
    ])
    expect(rules).toEqual([{ host: 'www.reddit.com', dailyCap: 2, minSpacingSeconds: 600 }])
    for (const r of rules) expect(UserRuleSchema.safeParse(r).success).toBe(true)
  })
  it('a user cap can tighten the site policy but never loosen it', () => {
    const bundled = BundledPolicySchema.parse(bundledJson)
    const base = effectiveRule('www.reddit.com', bundled, null)
    const strict = effectiveRule('www.reddit.com', bundled, null, toUserRules([{ host: 'www.reddit.com', daily_cap: 1, min_spacing_seconds: 86_400 }]))
    expect(strict.dailyCap).toBe(Math.min(1, base.dailyCap))
    expect(strict.minSpacingSeconds).toBe(86_400)
    const loose = effectiveRule('www.reddit.com', bundled, null, toUserRules([{ host: 'www.reddit.com', daily_cap: 10_000, min_spacing_seconds: 0 }]))
    expect(loose.dailyCap).toBe(base.dailyCap)
    expect(loose.minSpacingSeconds).toBe(base.minSpacingSeconds)
  })
  it('splits saved hosts into prompts of at most 20', () => {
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
})
