/**
 * Talking to the C4br extension from a page, through its gateway (C4br docs/PLAN.md,
 * Transport). The gateway exists only on origins the user connected in the extension's
 * popup; without it nothing answers and every call times out.
 *
 * The page is never trusted by the extension: it identifies us by the browser-stamped origin,
 * not by the appId we send. This client only pairs replies with requests.
 */

export const CHANNEL = 'c4br.v1'
export const APP_ID = 'competer-ext'

export interface Reply<T = unknown> {
  ok: boolean
  result?: T
  code?: string
  detail?: string
  auditId?: string
}

export interface PushEvent { event: string; data: unknown }

export interface Hello {
  version: string
  enabled: boolean
  session: { sessionId: string; capabilities: string[]; expiresAt: number } | null
  allowedHosts: string[]
}

type Win = Pick<Window, 'postMessage' | 'addEventListener' | 'removeEventListener'> & { location: { origin: string } }

let counter = 0
const newId = (p: string) => `${p}${Date.now().toString(36)}${(++counter).toString(36)}${Math.random().toString(36).slice(2, 8)}`

export class C4brClient {
  private pending = new Map<string, (r: Reply) => void>()
  private listeners = new Set<(e: PushEvent) => void>()
  private sessionId: string | undefined
  private readonly onMessage = (event: MessageEvent) => {
    if (event.source !== (this.win as unknown) || event.origin !== this.win.location.origin) return
    const d = event.data as { channel?: string; dir?: string; replyTo?: string; event?: string; data?: unknown } | null
    if (!d || d.channel !== CHANNEL || d.dir !== 'e2p') return
    if (typeof d.replyTo === 'string') {
      const done = this.pending.get(d.replyTo)
      if (done) {
        this.pending.delete(d.replyTo)
        done(d as Reply)
      }
    } else if (typeof d.event === 'string') {
      for (const l of this.listeners) l({ event: d.event, data: d.data })
    }
  }

  constructor(private readonly win: Win = window, private readonly timeoutMs = 4000) {
    this.win.addEventListener('message', this.onMessage as EventListener)
  }

  dispose() {
    this.win.removeEventListener('message', this.onMessage as EventListener)
    this.pending.clear()
    this.listeners.clear()
  }

  onEvent(fn: (e: PushEvent) => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  setSession(id: string | undefined) {
    this.sessionId = id
  }

  /** Send one request; resolves with the reply, or `{ ok: false, code: 'NO_EXTENSION' }` on timeout. */
  send<T = unknown>(kind: string, payload: unknown = {}): Promise<Reply<T>> {
    const msgId = newId('m')
    const msg = { channel: CHANNEL, v: 1, msgId, ts: Date.now(), dir: 'p2e', kind, appId: APP_ID, nonce: newId('n'), payload, ...(this.sessionId ? { sessionId: this.sessionId } : {}) }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(msgId)
        resolve({ ok: false, code: 'NO_EXTENSION' })
      }, this.timeoutMs)
      this.pending.set(msgId, (r) => {
        clearTimeout(timer)
        resolve(r as Reply<T>)
      })
      this.win.postMessage(msg, this.win.location.origin)
    })
  }

  /** Ask the user to allow several hostnames at once: one C4br window, one browser prompt (max 20). */
  requestHosts(hosts: string[]): Promise<Reply<{ status: string; consentId?: string }>> {
    return this.send('host.request', { hosts })
  }

  /** Hand the extension the user's own caps. It merges them strictest-wins: they only tighten. */
  setRules(rules: Array<{ host: string; dailyCap?: number; minSpacingSeconds?: number }>): Promise<Reply<{ count: number }>> {
    return this.send('rules.set', { rules })
  }

  async hello(): Promise<Reply<Hello>> {
    const r = await this.send<Hello>('hello')
    if (r.ok) this.setSession(r.result?.session?.sessionId)
    return r
  }
}
