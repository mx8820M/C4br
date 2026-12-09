import { describe, expect, it } from 'vitest'
import { CreateInput, UpdateInput, canMove, defaultTarget, isApprovedAsIs, takesTitle, toInserts, toUpdate } from './index'
import { buildDraftPrompt, parseDraft } from './draft'
import { pickFields, type Field } from '@/lib/c4br/prefill'

const field = (over: Partial<Field>): Field => ({ fieldKey: 'k', label: '', kind: 'textarea', required: false, maxChars: null, maxWords: null, ...over })

describe('creating actions', () => {
  it('takes the hostname from the address, never from the client', () => {
    const input = CreateInput.parse({ source: 'manual', text: 'Hi', targets: [{ channel: 'own', target_url: 'https://Forum.Example.org/c/show' }] })
    expect(toInserts('u1', input)).toEqual([expect.objectContaining({ user_id: 'u1', host: 'forum.example.org', target_url: 'https://Forum.Example.org/c/show' })])
    expect(CreateInput.safeParse({ source: 'manual', targets: [{ channel: 'own', target_url: 'https://x.org', host: 'evil.com' }] }).success).toBe(false)
    expect(CreateInput.safeParse({ source: 'manual', targets: [{ channel: 'own', target_url: 'http://x.org' }] }).success).toBe(false)
    expect(CreateInput.safeParse({ source: 'manual', targets: [] }).success).toBe(false)
  })
  it('a CompeteR post needs its id, and nothing else has one', () => {
    expect(CreateInput.safeParse({ source: 'competer2_priority', targets: [{ channel: 'x', target_url: defaultTarget('x') }] }).success).toBe(false)
    expect(CreateInput.safeParse({ source: 'manual', source_id: '6f9619ff-8b86-4d01-b42d-00c04fc964ff', targets: [{ channel: 'x', target_url: defaultTarget('x') }] }).success).toBe(false)
  })
  it('the client cannot write the approval', () => {
    expect(UpdateInput.safeParse({ approved_text: 'x' }).success).toBe(false)
    expect(UpdateInput.safeParse({ user_id: 'x' }).success).toBe(false)
    expect(toUpdate(UpdateInput.parse({ target_url: 'https://www.reddit.com/r/x/submit' })).host).toBe('www.reddit.com')
  })
  it('reddit targets the community submit page', () => {
    expect(defaultTarget('reddit', 'r/SaaS')).toBe('https://www.reddit.com/r/SaaS/submit')
    expect(defaultTarget('reddit', '')).toBe('https://www.reddit.com/submit')
  })
})

describe('status and approval', () => {
  it('only the buttons the UI has move the status', () => {
    expect(canMove('draft', 'approved')).toBe(true)
    expect(canMove('draft', 'prefilled')).toBe(false)
    expect(canMove('posted', 'removed')).toBe(true)
    expect(canMove('cancelled', 'posted')).toBe(false)
  })
  it('prefill only sends the approved text, unchanged', () => {
    const a = { status: 'approved' as const, approved_at: 't', approved_text: 'Hi', approved_title: null, approved_url: 'https://a.org/', text: 'Hi', title: null, target_url: 'https://a.org/' }
    expect(isApprovedAsIs(a)).toBe(true)
    expect(isApprovedAsIs({ ...a, text: 'Hi!' })).toBe(false)
    expect(isApprovedAsIs({ ...a, target_url: 'https://b.org/' })).toBe(false)
    expect(isApprovedAsIs({ ...a, status: 'draft' })).toBe(false)
  })
})

describe('drafting', () => {
  it('a thread answer never gets a title; a Reddit post does', () => {
    expect(takesTitle('reddit', 'thread')).toBe(false)
    expect(takesTitle('reddit', 'competer2_priority')).toBe(true)
    expect(takesTitle('x')).toBe(false)
  })
  it('the prompt carries the place, the limit, the style and the rules', () => {
    const p = buildDraftPrompt({ source: 'competer2_priority', sourceText: 'We shipped v2.', channel: 'x', host: 'x.com', community: null, style: { language: 'German', tone: 'dry' }, rules: 'No links.' })
    expect(p.system).toMatch(/280 characters/)
    expect(p.system).toMatch(/German/)
    expect(p.system).toMatch(/No links\./)
    expect(p.system).toMatch(/"text"/)
    expect(p.system).not.toMatch(/"title"/)
    expect(p.userMessage).toMatch(/We shipped v2\./)
  })
  it('reads JSON, fenced JSON or plain text from the model', () => {
    expect(parseDraft('{"title":"T","text":"B"}', 'reddit')).toEqual({ title: 'T', text: 'B' })
    expect(parseDraft('```json\n{"text":"B","title":"T"}\n```', 'x')).toEqual({ title: null, text: 'B' })
    expect(parseDraft('Just text', 'reddit')).toEqual({ title: null, text: 'Just text' })
    expect(parseDraft('{"title":"T","text":"B"}', 'reddit', 'thread')).toEqual({ title: null, text: 'B' })
  })
})

describe('picking the boxes to fill', () => {
  it('finds the title and the main text box', () => {
    const fields = [field({ fieldKey: 't', label: 'Title', kind: 'text', maxChars: 300 }), field({ fieldKey: 'b', label: 'Body text', kind: 'contenteditable', maxChars: 40000 })]
    expect(pickFields(fields, true)).toEqual({ title: fields[0], body: fields[1] })
    expect(pickFields(fields, false).title).toBeNull()
  })
  it('falls back to the largest box, or the only one', () => {
    const a = field({ fieldKey: 'a', label: 'Search', kind: 'text' })
    const b = field({ fieldKey: 'b', label: '(unlabelled box)', maxChars: 10000 })
    expect(pickFields([a, b], false).body).toEqual(b)
    expect(pickFields([a], false).body).toEqual(a)
    expect(pickFields([], false).body).toBeNull()
  })
})
