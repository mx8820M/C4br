/**
 * Outbound actions (C4br #6, migration 003): one row per item to place.
 *
 * Status: draft → approved → prefilled (the extension filled the box) → posted (the user
 * clicked the site's own Post and said so) → removed (the site took it down); or cancelled.
 * The approval itself is kept by a database trigger: it records the exact text, title and
 * address, and any edit forgets it. The panel never writes approved_* columns.
 */
import { z } from 'zod'
import { isValidPattern } from '@/lib/site-policy'
import { hostOf } from '@/lib/outbound'
import { CHAR_LIMIT, type ExtChannel } from '@/lib/channels'
import type { Action, ActionChannel, ActionStatus } from '@/types/database'

export const STATUS_LABEL: Record<ActionStatus, string> = {
  draft: 'Draft', approved: 'Approved', prefilled: 'Filled in', posted: 'Posted', removed: 'Removed', cancelled: 'Cancelled',
}
export const STATUS_COLOR: Record<ActionStatus, string> = {
  draft: 'gray', approved: 'blue', prefilled: 'cyan', posted: 'green', removed: 'red', cancelled: 'gray',
}

/** Where each native channel places a new item. Reddit needs a community: `/r/<name>/submit`. */
export function defaultTarget(channel: Exclude<ActionChannel, 'own'>, community?: string | null): string {
  if (channel === 'x') return 'https://x.com/compose/post'
  if (channel === 'bluesky') return 'https://bsky.app/'
  const sub = (community ?? '').replace(/^\/?r\//i, '').trim()
  return sub ? `https://www.reddit.com/r/${encodeURIComponent(sub)}/submit` : 'https://www.reddit.com/submit'
}

/** The site's character limit for the body, when the channel is known. */
export function bodyLimit(channel: ActionChannel): number | null {
  return channel === 'own' ? null : CHAR_LIMIT[channel as ExtChannel]
}
/** Only a new post on Reddit or a forum takes a separate title; a reply to a thread never does. */
export const takesTitle = (channel: ActionChannel, source?: string) => source !== 'thread' && (channel === 'reddit' || channel === 'own')

const https = z.string().trim().max(2048).refine((u) => hostOf(u) !== null, 'Enter a full https:// address')
const nullableText = (max: number) => z.string().max(max).nullable().default(null).transform((v) => (v && v.trim() ? v : null))

/** One destination to create an action for. */
export const TargetInput = z
  .object({
    channel: z.enum(['x', 'reddit', 'bluesky', 'own']),
    channel_id: z.string().uuid().nullable().default(null),
    target_url: https,
    community: nullableText(200),
  })
  .strict()

export const CreateInput = z
  .object({
    source: z.enum(['competer2_priority', 'competer2_seed', 'thread', 'manual']),
    source_id: z.string().uuid().nullable().default(null),
    source_text: z.string().max(40_000).nullable().default(null),
    text: z.string().max(40_000).default(''),
    targets: z.array(TargetInput).min(1).max(20),
  })
  .strict()
  .refine((c) => (c.source === 'competer2_priority' || c.source === 'competer2_seed') === !!c.source_id, { message: 'A CompeteR post needs its id', path: ['source_id'] })
export type CreateInput = z.infer<typeof CreateInput>

/** The rows to insert: the hostname always comes from the address, never from the client. */
export function toInserts(userId: string, input: CreateInput) {
  return input.targets.map((t) => ({
    user_id: userId,
    source: input.source,
    source_id: input.source_id,
    source_text: input.source_text,
    channel: t.channel,
    channel_id: t.channel_id,
    host: hostOf(t.target_url)!,
    target_url: t.target_url,
    community: t.community,
    text: input.text,
  }))
}

/** What the user may change. Status moves are limited to the buttons the UI has. */
export const UpdateInput = z
  .object({
    title: nullableText(300).optional(),
    text: z.string().max(40_000).optional(),
    target_url: https.optional(),
    community: nullableText(200).optional(),
    status: z.enum(['draft', 'approved', 'prefilled', 'posted', 'removed', 'cancelled']).optional(),
    posted_url: https.nullable().optional(),
    note: nullableText(1000).optional(),
    audit_id: z.string().max(128).nullable().optional(),
  })
  .strict()
export type UpdateInput = z.infer<typeof UpdateInput>

/** The update to write, with the hostname following the address. */
export function toUpdate(input: UpdateInput): Partial<Action> {
  const out: Partial<Action> = { ...input }
  if (input.target_url) out.host = hostOf(input.target_url)!
  return out
}

export const ACTION_COLUMNS = 'id, source, source_id, source_text, channel, channel_id, host, target_url, community, title, text, status, approved_title, approved_text, approved_url, approved_at, prefilled_at, posted_at, posted_url, removed_at, note, audit_id, created_at, updated_at'

/** Which status changes each status allows (the trigger enforces the approval rules on top). */
const NEXT: Record<ActionStatus, readonly ActionStatus[]> = {
  draft: ['approved', 'posted', 'cancelled'],
  approved: ['draft', 'prefilled', 'posted', 'cancelled'],
  prefilled: ['prefilled', 'draft', 'posted', 'cancelled'],
  posted: ['removed', 'draft'],
  removed: ['draft'],
  cancelled: ['draft'],
}
export const canMove = (from: ActionStatus, to: ActionStatus) => from === to || NEXT[from].includes(to)

/** Is this exactly what was approved? Prefill sends only an approved item, unchanged. */
export function isApprovedAsIs(a: Pick<Action, 'status' | 'approved_at' | 'approved_text' | 'approved_title' | 'approved_url' | 'text' | 'title' | 'target_url'>) {
  return !!a.approved_at && (a.status === 'approved' || a.status === 'prefilled')
    && a.approved_text === a.text && (a.approved_title ?? null) === (a.title ?? null) && a.approved_url === a.target_url
}

export { isValidPattern }
