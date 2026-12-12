/**
 * "Ready to post": approved items the user has not filled in yet (C4br 0.1.1).
 *
 * Served to the extension's toolbar badge and popup list by `GET /api/ext/ready`. The shape is
 * mirrored by the extension's `ReadySchema` (extension/core/ready.ts): change both together.
 * Only an id, a short title and the hostname leave the panel; never the text itself.
 */
import { isApprovedAsIs } from '@/lib/actions'
import type { Action } from '@/types/database'

export const READY_MAX_ITEMS = 20
export const READY_TITLE_MAX = 80

export interface ReadyItem { id: string; title: string; host: string }
export interface Ready { count: number; items: ReadyItem[] }

type Row = Pick<Action, 'id' | 'host' | 'status' | 'approved_at' | 'approved_text' | 'approved_title' | 'approved_url' | 'text' | 'title' | 'target_url'>

/** A one-line label: the title, else the start of the text, cut to READY_TITLE_MAX characters. */
export function readyTitle(a: Pick<Action, 'title' | 'text'>): string {
  const raw = (a.title?.trim() || a.text.trim() || '(untitled)').replace(/\s+/g, ' ')
  return raw.length > READY_TITLE_MAX ? `${raw.slice(0, READY_TITLE_MAX - 1)}…` : raw
}

/** Approved exactly as it stands and not filled in yet (`prefilled` drops off the list). */
export function toReady(rows: readonly Row[]): Ready {
  const ready = rows.filter((a) => a.status === 'approved' && isApprovedAsIs(a))
  return { count: ready.length, items: ready.slice(0, READY_MAX_ITEMS).map((a) => ({ id: a.id, title: readyTitle(a), host: a.host })) }
}
