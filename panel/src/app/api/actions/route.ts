import { NextResponse } from 'next/server'
import { badRequest, readBody, requireUser } from '@/lib/auth/session'
import { ACTION_COLUMNS, CreateInput, toInserts } from '@/lib/actions'

export const dynamic = 'force-dynamic'

const MAX_OPEN = 500

/** The user's outbound actions, newest first (RLS own rows). `?open=1` hides posted, removed and cancelled. */
export async function GET(request: Request) {
  const u = await requireUser()
  if (!u.ok) return u.response
  const open = new URL(request.url).searchParams.get('open') === '1'
  let q = u.supabase.from('ext_actions').select(ACTION_COLUMNS).order('created_at', { ascending: false }).limit(200)
  if (open) q = q.in('status', ['draft', 'approved', 'prefilled'])
  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}

/** Create one action per destination, all from the same source. They start as drafts (the trigger sees to it). */
export async function POST(request: Request) {
  const u = await requireUser()
  if (!u.ok) return u.response
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = CreateInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { count } = await u.supabase.from('ext_actions').select('id', { count: 'exact', head: true }).in('status', ['draft', 'approved', 'prefilled'])
  if ((count ?? 0) + parsed.data.targets.length > MAX_OPEN) return badRequest(`You have ${count} open items: post or cancel some first.`)
  const { data, error } = await u.supabase.from('ext_actions').insert(toInserts(u.userId, parsed.data)).select(ACTION_COLUMNS)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}
