import { NextResponse } from 'next/server'
import { badRequest, readBody, requireUser } from '@/lib/auth/session'
import { ProposalInput } from '@/lib/outbound'

export const dynamic = 'force-dynamic'

const COLUMNS = 'id, kind, host, url, note, status, admin_note, decided_at, created_at'
const MAX_PENDING = 20

/** The user's own proposals, newest first (RLS). */
export async function GET() {
  const u = await requireUser()
  if (!u.ok) return u.response
  const { data, error } = await u.supabase.from('ext_proposals').select(COLUMNS).order('created_at', { ascending: false }).limit(100)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}

/** File a proposal: "add this site" or "my post was removed here". RLS only accepts pending ones. */
export async function POST(request: Request) {
  const u = await requireUser()
  if (!u.ok) return u.response
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = ProposalInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { count } = await u.supabase.from('ext_proposals').select('id', { count: 'exact', head: true }).eq('status', 'pending')
  if ((count ?? 0) >= MAX_PENDING) return badRequest(`You have ${MAX_PENDING} proposals waiting already: please wait for a decision.`)
  const { data, error } = await u.supabase.from('ext_proposals').insert({ ...parsed.data, user_id: u.userId }).select(COLUMNS).single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}
