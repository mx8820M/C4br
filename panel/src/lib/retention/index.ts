/**
 * Retention (PRIVACY.md, "Other people's data"): a thread pasted or read for "Answer a thread"
 * holds other people's words. It is kept 30 days so the answer can be redrafted, then cleared.
 * The answer itself, written by the user, stays until they delete the item.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

export const THREAD_TEXT_DAYS = 30
export const SWEEP_EVERY_MS = 60 * 60 * 1000

export function threadCutoff(now: Date): string {
  return new Date(now.getTime() - THREAD_TEXT_DAYS * 86_400_000).toISOString()
}

/** Clear thread text older than the limit, for every user (service role). Returns how many rows. */
export async function sweepThreadText(admin: SupabaseClient<Database>, now = new Date()): Promise<number> {
  const { data, error } = await admin
    .from('ext_actions')
    .update({ source_text: null })
    .eq('source', 'thread')
    .not('source_text', 'is', null)
    .lt('created_at', threadCutoff(now))
    .select('id')
  if (error) throw new Error(error.message)
  return data?.length ?? 0
}
