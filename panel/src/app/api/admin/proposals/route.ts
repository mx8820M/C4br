import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'

export const dynamic = 'force-dynamic'

/**
 * Pending proposals first, then the latest decided ones. The proposer is shown by email,
 * read with the service role after the admin check, and only here.
 */
export async function GET() {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  const [pending, decided] = await Promise.all([
    a.admin.from('ext_proposals').select('*').eq('status', 'pending').order('created_at').limit(200),
    a.admin.from('ext_proposals').select('*').neq('status', 'pending').order('decided_at', { ascending: false }).limit(50),
  ])
  if (pending.error || decided.error) return NextResponse.json({ error: (pending.error ?? decided.error)!.message }, { status: 500 })
  const ids = [...new Set([...(pending.data ?? []), ...(decided.data ?? [])].map((p) => p.user_id))]
  const { data: profiles } = ids.length ? await a.admin.from('profiles').select('id, email').in('id', ids) : { data: [] }
  const email = new Map((profiles ?? []).map((p) => [p.id, p.email]))
  const withEmail = <T extends { user_id: string }>(rows: T[]) => rows.map((r) => ({ ...r, email: email.get(r.user_id) ?? null }))
  return NextResponse.json({ pending: withEmail(pending.data ?? []), decided: withEmail(decided.data ?? []) })
}
