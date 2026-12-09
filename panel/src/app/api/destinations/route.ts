import { NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

/** The curated destinations, active ones only (RLS). "Who tested it" stays with the admins. */
export async function GET() {
  const u = await requireUser()
  if (!u.ok) return u.response
  const { data, error } = await u.supabase
    .from('ext_destinations')
    .select('id, name, kind, host, url, notes, rules_summary, tested_at')
    .order('host')
    .order('name')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}
