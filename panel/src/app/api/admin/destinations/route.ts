import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { badRequest, readBody } from '@/lib/auth/session'
import { DestinationInput } from '@/lib/outbound'
import { DESTINATION_COLUMNS, listDestinations, recordDestinationChange } from '@/lib/server/site-policy'
import type { Destination } from '@/types/database'

export const dynamic = 'force-dynamic'

/** Every curated destination, active or not. Admins only. */
export async function GET() {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  try {
    return NextResponse.json(await listDestinations(a.admin))
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Failed' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = DestinationInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { data, error } = await a.admin.from('ext_destinations').insert(parsed.data).select(DESTINATION_COLUMNS).single()
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'That hostname already has a destination with this name.' : error.message }, { status: error.code === '23505' ? 409 : 500 })
  await recordDestinationChange(a.admin, 'create', null, data as Destination, a.email)
  return NextResponse.json(data, { status: 201 })
}
