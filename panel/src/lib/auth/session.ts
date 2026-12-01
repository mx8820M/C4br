import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Server = Awaited<ReturnType<typeof createClient>>

/**
 * The signed-in user and an RLS-bound client, or a 401 to return.
 * Every route that acts for a user starts here.
 */
export async function requireUser(): Promise<
  { ok: true; supabase: Server; userId: string; email: string | null } | { ok: false; response: NextResponse }
> {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  return { ok: true, supabase, userId: user.id, email: user.email ?? null }
}

/** The JSON body, or a 400 to return. */
export async function readBody(request: Request): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  try {
    return { ok: true, body: await request.json() }
  } catch {
    return { ok: false, response: NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }
  }
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 })
}
