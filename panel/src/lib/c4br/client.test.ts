// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { C4brClient, CHANNEL } from './client'

/** Deliver a message the way a browser does: from this window, with its origin. */
const deliver = (data: unknown) => window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: window }))

/** A fake gateway in the same window: answers p2e messages like the real one. */
function fakeGateway(handler: (msg: Record<string, unknown>) => unknown) {
  const listener = (e: MessageEvent) => {
    const d = e.data as Record<string, unknown>
    if (d?.channel !== CHANNEL || d.dir !== 'p2e') return
    const result = handler(d)
    setTimeout(() => deliver({ channel: CHANNEL, v: 1, dir: 'e2p', replyTo: d.msgId, ok: true, result }), 0)
  }
  window.addEventListener('message', listener)
  return () => window.removeEventListener('message', listener)
}

let cleanups: Array<() => void> = []
afterEach(() => { cleanups.forEach((c) => c()); cleanups = [] })

describe('C4brClient', () => {
  it('times out with NO_EXTENSION when no gateway answers', async () => {
    const c = new C4brClient(window, 50)
    cleanups.push(() => c.dispose())
    expect(await c.send('hello')).toEqual({ ok: false, code: 'NO_EXTENSION' })
  })
  it('pairs replies by msgId and remembers the session from hello', async () => {
    const seen: Record<string, unknown>[] = []
    cleanups.push(fakeGateway((m) => {
      seen.push(m)
      return m.kind === 'hello' ? { version: '0.1.0', enabled: true, session: { sessionId: 'ss_1', capabilities: ['page.read'], expiresAt: 1 }, allowedHosts: [] } : { echo: m.kind }
    }))
    const c = new C4brClient(window, 1000)
    cleanups.push(() => c.dispose())
    const [h, x] = await Promise.all([c.hello(), c.send('session.status', { consentId: 'cs_1' })])
    expect(h.result?.version).toBe('0.1.0')
    expect(x.result).toEqual({ echo: 'session.status' })
    await c.send('page.read', { tabId: 1 })
    expect(seen.at(-1)).toMatchObject({ kind: 'page.read', sessionId: 'ss_1', appId: 'competer-ext', v: 1, dir: 'p2e' })
  })
  it('delivers pushed events and ignores other channels', async () => {
    const c = new C4brClient(window, 1000)
    cleanups.push(() => c.dispose())
    const events: string[] = []
    c.onEvent((e) => events.push(e.event))
    deliver({ channel: 'other', dir: 'e2p', event: 'nope' })
    deliver({ channel: CHANNEL, v: 1, dir: 'e2p', event: 'consent.decided', data: {} })
    // A message from another origin (e.g. an embedded frame) is ignored.
    window.dispatchEvent(new MessageEvent('message', { data: { channel: CHANNEL, v: 1, dir: 'e2p', event: 'forged' }, origin: 'https://evil.com', source: window }))
    await new Promise((r) => setTimeout(r, 20))
    expect(events).toEqual(['consent.decided'])
  })
})
