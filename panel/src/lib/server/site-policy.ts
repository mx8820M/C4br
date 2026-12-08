import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Destination, PolicyEntry } from '@/types/database'

type Admin = SupabaseClient<Database>

const COLUMNS = 'id, host, blocked, max_grade, daily_cap, min_spacing_seconds, note, created_by, created_at, updated_at'

export async function listEntries(admin: Admin): Promise<PolicyEntry[]> {
  const { data, error } = await admin.from('ext_policy_entries').select(COLUMNS).order('host')
  if (error) throw new Error(error.message)
  return (data ?? []) as PolicyEntry[]
}

/** The list's version: the newest history id. It only grows, because history is append-only. */
export async function currentVersion(admin: Admin): Promise<number> {
  const { data, error } = await admin.from('ext_policy_history').select('id').order('id', { ascending: false }).limit(1)
  if (error) throw new Error(error.message)
  return (data?.[0] as { id: number } | undefined)?.id ?? 0
}

export async function recordHistory(
  admin: Admin,
  h: { host: string; action: 'create' | 'update' | 'delete'; before: Partial<PolicyEntry> | null; after: Partial<PolicyEntry> | null; reason: string; changed_by: string },
) {
  const { error } = await admin.from('ext_policy_history').insert(h)
  if (error) throw new Error(error.message)
}

export const ENTRY_COLUMNS = COLUMNS

export const DESTINATION_COLUMNS = 'id, name, kind, host, url, notes, rules_summary, tested_by, tested_at, active, created_at, updated_at'

/** Curated destinations; `activeOnly` for the public list. */
export async function listDestinations(admin: Admin, activeOnly = false): Promise<Destination[]> {
  let q = admin.from('ext_destinations').select(DESTINATION_COLUMNS).order('host').order('name')
  if (activeOnly) q = q.eq('active', true)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return (data ?? []) as Destination[]
}

/**
 * A change to the recommended destinations is a change to the live list, so it is recorded in
 * the same append-only history: that bumps the list's version, and the extension picks it up.
 */
export async function recordDestinationChange(
  admin: Admin,
  action: 'create' | 'update' | 'delete',
  before: Destination | null,
  after: Destination | null,
  changedBy: string,
) {
  const d = (after ?? before)!
  const verb = action === 'create' ? 'added' : action === 'delete' ? 'removed' : 'changed'
  await recordHistory(admin, {
    host: d.host,
    action,
    before: before as unknown as Partial<PolicyEntry> | null,
    after: after as unknown as Partial<PolicyEntry> | null,
    reason: `Recommended destination ${verb}: ${d.name}`.slice(0, 500),
    changed_by: changedBy,
  })
}
