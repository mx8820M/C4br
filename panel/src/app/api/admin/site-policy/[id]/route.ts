import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth/require-admin'
import { badRequest, readBody } from '@/lib/auth/session'
import { EntryInput } from '@/lib/site-policy'
import { ENTRY_COLUMNS, recordHistory } from '@/lib/server/site-policy'

export const dynamic = 'force-dynamic'

const Id = z.string().uuid()
const Reason = z.object({ reason: z.string().trim().min(3, 'Say why, in a few words').max(500) }).strict()

/** Change an entry (the hostname stays). */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown entry')
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = EntryInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { reason, host, ...fields } = parsed.data
  const { data: before } = await a.admin.from('ext_policy_entries').select(ENTRY_COLUMNS).eq('id', params.id).maybeSingle()
  if (!before) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if ((before as { host: string }).host !== host) return badRequest('The hostname of an entry cannot change: remove it and add a new one.')
  const { data, error } = await a.admin
    .from('ext_policy_entries')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', params.id)
    .select(ENTRY_COLUMNS)
    .single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await recordHistory(a.admin, { host, action: 'update', before, after: data, reason, changed_by: a.email })
  return NextResponse.json({ entry: data })
}

/** Remove an entry. The body carries the reason, kept in the history. */
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown entry')
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = Reason.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { data: before } = await a.admin.from('ext_policy_entries').select(ENTRY_COLUMNS).eq('id', params.id).maybeSingle()
  if (!before) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { error } = await a.admin.from('ext_policy_entries').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  await recordHistory(a.admin, { host: (before as { host: string }).host, action: 'delete', before, after: null, reason: parsed.data.reason, changed_by: a.email })
  return NextResponse.json({ ok: true })
}
