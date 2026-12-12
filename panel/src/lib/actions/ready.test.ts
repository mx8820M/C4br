import { describe, expect, it } from 'vitest'
import { READY_MAX_ITEMS, READY_TITLE_MAX, readyTitle, toReady } from './ready'
import { ReadySchema } from '../../../../extension/core/ready'

const row = (over: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(), host: 'www.reddit.com', status: 'approved' as const, approved_at: '2026-12-01T00:00:00Z',
  approved_text: 'Hello', approved_title: 'Title', approved_url: 'https://www.reddit.com/r/x/submit',
  text: 'Hello', title: 'Title', target_url: 'https://www.reddit.com/r/x/submit', ...over,
})

describe('ready to post', () => {
  it('keeps approved items that are unchanged since approval', () => {
    const r = toReady([row(), row({ text: 'edited' }), row({ status: 'prefilled' }), row({ status: 'draft', approved_at: null })])
    expect(r.count).toBe(1)
    expect(r.items[0]).toMatchObject({ title: 'Title', host: 'www.reddit.com' })
  })
  it('caps the list but counts everything', () => {
    const r = toReady(Array.from({ length: READY_MAX_ITEMS + 5 }, () => row()))
    expect(r.count).toBe(READY_MAX_ITEMS + 5)
    expect(r.items).toHaveLength(READY_MAX_ITEMS)
  })
  it('labels by title, else the text, on one short line', () => {
    expect(readyTitle({ title: null, text: 'a\n\nb' })).toBe('a b')
    expect(readyTitle({ title: null, text: 'x'.repeat(200) })).toHaveLength(READY_TITLE_MAX)
  })
  it('matches the shape the extension accepts', () => {
    expect(ReadySchema.safeParse(toReady([row({ title: null, text: 'y'.repeat(500) })])).success).toBe(true)
  })
})
