import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseAdmin, missingServiceRoleConfig } from '@/lib/supabase/admin'
import type { Database } from '@/types/database'
import { isAdminEmail } from './admin'

/**
 * Every /api/admin route starts here. UI hiding is never the boundary: this
 * is. Only after the signed-in email is on ADMIN_EMAILS does the route get
 * the service-role client, which reads every user's rows (RLS does not
 * apply to it); it never reaches the browser.
 */
export async function requireAdmin(): Promise<
  | { ok: true; userId: string; email: string; supabase: Awaited<ReturnType<typeof createClient>>; admin: SupabaseClient<Database> }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  if (!isAdminEmail(user.email)) return { ok: false, response: NextResponse.json({ error: 'Admins only.' }, { status: 403 }) }
  const missing = missingServiceRoleConfig()
  if (missing.length) return { ok: false, response: NextResponse.json({ error: `Server is misconfigured: ${missing.join(', ')} is not set.` }, { status: 503 }) }
  return { ok: true, userId: user.id, email: user.email!, supabase, admin: getSupabaseAdmin() }
}
