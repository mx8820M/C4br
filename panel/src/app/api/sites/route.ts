import { NextResponse } from 'next/server'
import { badRequest, readBody, requireUser } from '@/lib/auth/session'
import { SitesInput } from '@/lib/outbound'

export const dynamic = 'force-dynamic'

/** The hostnames the user saved to their account, to restore after a reinstall (RLS own rows). */
export async function GET() {
  const u = await requireUser()
  if (!u.ok) return u.response
  const { data, error } = await u.supabase.from('ext_user_sites').select('host, saved_at').order('host')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}

/**
 * Replace the saved list with what the extension reports now. Only ever on the user's click
 * ("Save my sites"): the panel never saves the list by itself.
 */
export async function PUT(request: Request) {
  const u = await requireUser()
  if (!u.ok) return u.response
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = SitesInput.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const hosts = [...new Set(parsed.data.hosts)]
  const del = await u.supabase.from('ext_user_sites').delete().eq('user_id', u.userId)
  if (del.error) return NextResponse.json({ error: del.error.message }, { status: 500 })
  if (hosts.length) {
    const { error } = await u.supabase.from('ext_user_sites').insert(hosts.map((host) => ({ user_id: u.userId, host })))
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ saved: hosts.length })
}

/** Forget the saved list. */
export async function DELETE() {
  const u = await requireUser()
  if (!u.ok) return u.response
  const { error } = await u.supabase.from('ext_user_sites').delete().eq('user_id', u.userId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
