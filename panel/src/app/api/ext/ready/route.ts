import { NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth/session'
import { toReady } from '@/lib/actions/ready'

export const dynamic = 'force-dynamic'

const COLUMNS = 'id, host, status, approved_at, approved_text, approved_title, approved_url, text, title, target_url'

/**
 * The extension's toolbar badge and "Ready to post" list (C4br 0.1.1): the signed-in user's
 * approved items, newest approval first (RLS own rows). The extension fetches this from its
 * background with the shared login cookie; it holds the panel's host permission, so no CORS.
 */
export async function GET() {
  const u = await requireUser()
  if (!u.ok) return u.response
  const { data, error } = await u.supabase
    .from('ext_actions')
    .select(COLUMNS)
    .eq('status', 'approved')
    .order('approved_at', { ascending: false })
    .limit(200)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(toReady(data ?? []), { headers: { 'Cache-Control': 'no-store' } })
}
