import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth/require-admin'
import { badRequest, readBody } from '@/lib/auth/session'
import { EntryInput } from '@/lib/site-policy'
import { ENTRY_COLUMNS, currentVersion, listEntries, recordHistory } from '@/lib/server/site-policy'

export const dynamic = 'force-dynamic'

/** The live entries, the version and the latest changes. Admins only. */
export async function GET() {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  try {
    const [entries, version, history] = await Promise.all([
      listEntries(a.admin),
      currentVersion(a.admin),
      a.admin.from('ext_policy_history').select('*').order('id', { ascending: false }).limit(50),
    ])
    return NextResponse.json({ entries, version, history: history.data ?? [] })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Failed' }, { status: 500 })
  }
}

/** Add an entry for a hostname (one entry per hostname). */
export async function POST(request: Request) {
  const a = await requireAdmin()
  if (!a.ok) return a.response
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = EntryInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const { reason, ...fields } = parsed.data
  const { data, error } = await a.admin
    .from('ext_policy_entries')
    .insert({ ...fields, created_by: a.email })
    .select(ENTRY_COLUMNS)
    .single()
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'That hostname already has an entry: edit it instead.' : error.message }, { status: error.code === '23505' ? 409 : 500 })
  await recordHistory(a.admin, { host: fields.host, action: 'create', before: null, after: data, reason, changed_by: a.email })
  return NextResponse.json({ entry: data }, { status: 201 })
}
