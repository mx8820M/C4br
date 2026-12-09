import { NextResponse } from 'next/server'
import { z } from 'zod'
import { badRequest, readBody, requireUser } from '@/lib/auth/session'
import { ACTION_COLUMNS, UpdateInput, canMove, toUpdate } from '@/lib/actions'
import type { ActionStatus } from '@/types/database'

export const dynamic = 'force-dynamic'

const Id = z.string().uuid()

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const u = await requireUser()
  if (!u.ok) return u.response
  if (!Id.safeParse(params.id).success) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { data, error } = await u.supabase.from('ext_actions').select(ACTION_COLUMNS).eq('id', params.id).maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(data)
}

/**
 * Edit the draft or move its status. Approving is `status: 'approved'`: the database records
 * the exact text, title and address, and forgets it on the next edit.
 */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const u = await requireUser()
  if (!u.ok) return u.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown item')
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = UpdateInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  if (parsed.data.status) {
    const { data: cur } = await u.supabase.from('ext_actions').select('status').eq('id', params.id).maybeSingle()
    if (!cur) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (!canMove(cur.status as ActionStatus, parsed.data.status)) return badRequest(`A ${cur.status} item cannot become ${parsed.data.status}.`)
  }
  const { data, error } = await u.supabase.from('ext_actions').update(toUpdate(parsed.data)).eq('id', params.id).select(ACTION_COLUMNS).maybeSingle()
  if (error) return NextResponse.json({ error: error.code === '23514' ? error.message.replace(/^ext_actions: /, '') : error.message }, { status: error.code === '23514' ? 400 : 500 })
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(data)
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const u = await requireUser()
  if (!u.ok) return u.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown item')
  const { error } = await u.supabase.from('ext_actions').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
