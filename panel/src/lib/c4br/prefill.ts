/**
 * "Open and prefill" and "Read the thread", driven from the panel through the extension.
 *
 * Every step is an ordinary request the extension checks on its own (session, allowed
 * hostname, site policy, limits, Firefox's data permission); this file only sequences them
 * and turns refusals into something a person can act on. The user always clicks Post.
 */
import type { C4brClient, Reply } from './client'

export interface Field { fieldKey: string; label: string; kind: 'textarea' | 'text' | 'contenteditable' | 'select'; required: boolean; maxChars: number | null; maxWords: number | null }
export interface ReadResult {
  adapterId: string
  meta: { title: string; community: string | null; path: string }
  rules: { text: string; source: string; url?: string } | null
  fields: Field[]
  context?: { title: string; text: string }
}

/** What the person should do about a refusal. */
export function explain(code: string | undefined, host: string): string {
  switch (code) {
    case 'NO_EXTENSION': return 'The extension did not answer on this page. Open the Extension page to connect it.'
    case 'SESSION_MISSING': case 'SESSION_EXPIRED': return 'Connect the extension first (Extension page → Connect).'
    case 'HOST_DENIED': case 'BROWSER_PERMISSION_MISSING': return `Allow ${host} in the extension first.`
    case 'HOST_BLOCKED': return `${host} is blocked by the site policy.`
    case 'CONSENT_DENIED': return 'Reading the page needs your permission to send page text to CompeteR. Confirm it in the window that opened, then try again.'
    case 'LIMIT_EXCEEDED': return `Today's limit for ${host} is reached.`
    case 'COOLDOWN': return `Too soon after the last one on ${host}: wait a little.`
    case 'GRADE_TOO_HIGH': return `The site policy allows only reading on ${host}: copy the text instead.`
    case 'KILL_SWITCH': return 'C4br is turned off. Turn it on in its popup.'
    case 'CAPABILITY_DENIED': return 'This connection was made without that permission: reconnect on the Extension page.'
    default: return `The extension refused (${code ?? 'unknown'}).`
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Open the address in a new tab and read it once it has loaded. A page still loading answers
 * BAD_TARGET or INTERNAL_ERROR, so reading is retried for a few seconds.
 */
export async function openAndRead(client: C4brClient, url: string, include: 'context'[] = [], tries = 12): Promise<{ ok: true; tabId: number; read: ReadResult } | { ok: false; reply: Reply }> {
  const nav = await client.send<{ tabId: number | null }>('page.navigate', { url })
  if (!nav.ok) return { ok: false, reply: nav }
  const tabId = nav.result?.tabId
  if (typeof tabId !== 'number') return { ok: false, reply: { ok: false, code: 'INTERNAL_ERROR', detail: 'no tab' } }
  let last: Reply<ReadResult> = { ok: false, code: 'INTERNAL_ERROR' }
  for (let i = 0; i < tries; i++) {
    await sleep(i === 0 ? 1500 : 1000)
    last = await client.send<ReadResult>('page.read', include.length ? { tabId, include } : { tabId })
    if (last.ok && last.result) {
      if (last.result.fields.length > 0 || include.length) return { ok: true, tabId, read: last.result }
      continue // the boxes may not be on the page yet
    }
    if (last.code !== 'BAD_TARGET' && last.code !== 'INTERNAL_ERROR') break
  }
  return last.ok && last.result ? { ok: true, tabId, read: last.result } : { ok: false, reply: last }
}

const isBody = (f: Field) => f.kind === 'textarea' || f.kind === 'contenteditable'
const TITLE = /title|subject|headline/i

/** The boxes to fill: the title (if there is one and a title was approved) and the main text box. */
export function pickFields(fields: readonly Field[], wantTitle: boolean): { title: Field | null; body: Field | null } {
  const titleField = wantTitle ? fields.find((f) => (f.kind === 'text' || f.kind === 'textarea') && TITLE.test(f.label)) ?? null : null
  const rest = fields.filter((f) => f !== titleField && f.kind !== 'select')
  const named = rest.find((f) => isBody(f) && /body|text|comment|reply|post|message|content|description/i.test(f.label))
  const largest = [...rest].filter(isBody).sort((a, b) => (b.maxChars ?? 1e9) - (a.maxChars ?? 1e9))[0]
  const body = named ?? largest ?? (rest.length === 1 ? rest[0]! : null)
  return { title: titleField, body }
}

/** Fill the boxes of one item (a title and its body) in one request: one fill for the limits. */
export async function fill(client: C4brClient, tabId: number, fills: Array<{ field: Field; text: string }>) {
  return client.send('page.fill', { tabId, fills: fills.map((f) => ({ fieldKey: f.field.fieldKey, text: f.text })) })
}
