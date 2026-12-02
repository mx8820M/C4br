import { describe, expect, it } from 'vitest'
import { ChannelsBody, composeUrl, toUpserts } from './index'

describe('channel settings from the panel', () => {
  it('accepts x, reddit and bluesky, never linkedin', () => {
    expect(ChannelsBody.safeParse({ x: { tone: 'Direct' } }).success).toBe(true)
    expect(ChannelsBody.safeParse({ linkedin: { tone: 'Direct' } }).success).toBe(false)
  })
  it('mirrors CompeteR-2\'s limits', () => {
    expect(ChannelsBody.safeParse({ reddit: { max_word_count: 5 } }).success).toBe(false)
    expect(ChannelsBody.safeParse({ reddit: { emoji_max: 11 } }).success).toBe(false)
    expect(ChannelsBody.safeParse({ reddit: { language: 'Klingon' } }).success).toBe(false)
    expect(ChannelsBody.safeParse({ reddit: { surprise: 1 } }).success).toBe(false)
  })
  it('writes only what was sent', () => {
    expect(toUpserts('u1', { x: { tone: 'Direct' }, bluesky: {} })).toEqual([{ user_id: 'u1', channel: 'x', tone: 'Direct' }])
  })
  it('builds each site\'s compose link', () => {
    expect(composeUrl('x', 'a b&c')).toBe('https://x.com/intent/tweet?text=a%20b%26c')
    expect(composeUrl('bluesky', 'hi')).toBe('https://bsky.app/intent/compose?text=hi')
    expect(composeUrl('reddit', 'hi')).toBe('https://www.reddit.com/submit?selftext=true&text=hi')
  })
})
