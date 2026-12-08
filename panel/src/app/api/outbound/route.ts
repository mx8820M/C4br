import { NextResponse } from 'next/server'
import { badRequest, readBody, requireUser } from '@/lib/auth/session'
import { ChannelInput } from '@/lib/outbound'

export const dynamic = 'force-dynamic'

const COLUMNS = 'id, destination_id, name, kind, host, url, language, tone, notes, daily_cap, min_spacing_seconds, created_at, updated_at'
const MAX_CHANNELS = 200

/** The signed-in user's own outbound channels (ext_channels, RLS own rows). */
export async function GET() {
  const u = await requireUser()
  if (!u.ok) return u.response
  const { data, error } = await u.supabase.from('ext_channels').select(COLUMNS).order('created_at')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}

export async function POST(request: Request) {
  const u = await requireUser()
  if (!u.ok) return u.response
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = ChannelInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { count } = await u.supabase.from('ext_channels').select('id', { count: 'exact', head: true })
  if ((count ?? 0) >= MAX_CHANNELS) return badRequest(`You have ${MAX_CHANNELS} channels already: remove one first.`)
  const { data, error } = await u.supabase.from('ext_channels').insert({ ...parsed.data, user_id: u.userId }).select(COLUMNS).single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}
