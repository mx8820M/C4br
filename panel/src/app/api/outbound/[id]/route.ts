import { NextResponse } from 'next/server'
import { z } from 'zod'
import { badRequest, readBody, requireUser } from '@/lib/auth/session'
import { ChannelInput } from '@/lib/outbound'

export const dynamic = 'force-dynamic'

const Id = z.string().uuid()
const COLUMNS = 'id, destination_id, name, kind, host, url, language, tone, notes, daily_cap, min_spacing_seconds, created_at, updated_at'

/** Change one of the user's channels. RLS limits it to their own rows. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const u = await requireUser()
  if (!u.ok) return u.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown channel')
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = ChannelInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { data, error } = await u.supabase
    .from('ext_channels')
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq('id', params.id)
    .select(COLUMNS)
    .maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(data)
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const u = await requireUser()
  if (!u.ok) return u.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown channel')
  const { error } = await u.supabase.from('ext_channels').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
