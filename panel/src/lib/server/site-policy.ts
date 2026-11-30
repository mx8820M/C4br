import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, PolicyEntry } from '@/types/database'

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
