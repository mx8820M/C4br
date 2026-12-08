import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth/require-admin'
import { badRequest, readBody } from '@/lib/auth/session'
import { DestinationInput } from '@/lib/outbound'
import { DESTINATION_COLUMNS, recordDestinationChange } from '@/lib/server/site-policy'
import type { Destination } from '@/types/database'

export const dynamic = 'force-dynamic'

const Id = z.string().uuid()

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown destination')
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = DestinationInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { data: before } = await a.admin.from('ext_destinations').select(DESTINATION_COLUMNS).eq('id', params.id).maybeSingle()
  if (!before) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { data, error } = await a.admin
    .from('ext_destinations')
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq('id', params.id)
    .select(DESTINATION_COLUMNS)
    .single()
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'That hostname already has a destination with this name.' : error.message }, { status: error.code === '23505' ? 409 : 500 })
  await recordDestinationChange(a.admin, 'update', before as Destination, data as Destination, a.email)
  return NextResponse.json(data)
}

/** Remove a destination. Users' channels made from it keep their own copy (destination_id → NULL). */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown destination')
  const { data: before } = await a.admin.from('ext_destinations').select(DESTINATION_COLUMNS).eq('id', params.id).maybeSingle()
  if (!before) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { error } = await a.admin.from('ext_destinations').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await recordDestinationChange(a.admin, 'delete', before as Destination, null, a.email)
  return NextResponse.json({ ok: true })
}
