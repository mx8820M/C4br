import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireUser } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

const Params = z.object({ kind: z.enum(['priority', 'seed']), id: z.string().uuid() })

/**
 * The text of one of the user's CompeteR-2 posts, for "Promote this post" (CompeteR-2 #101):
 * a post priority (scheduled or published) or a saved post draft. Read with the user's own
 * session, so RLS returns only their rows; nothing is copied into the panel's tables.
 */
export async function GET(_req: Request, { params }: { params: { kind: string; id: string } }) {
  const u = await requireUser()
  if (!u.ok) return u.response
  const p = Params.safeParse(params)
  if (!p.success) return NextResponse.json({ error: 'Unknown post' }, { status: 404 })
  if (p.data.kind === 'priority') {
    const { data } = await u.supabase.from('priorities').select('id, type, draft, done_at, executed_at').eq('id', p.data.id).maybeSingle()
    if (!data || data.type !== 'post' || !data.draft) return NextResponse.json({ error: 'Post not found' }, { status: 404 })
    return NextResponse.json({ text: data.draft, published: !!(data.executed_at || data.done_at) })
  }
  const { data } = await u.supabase.from('post_seeds').select('id, text').eq('id', p.data.id).maybeSingle()
  if (!data) return NextResponse.json({ error: 'Post not found' }, { status: 404 })
  return NextResponse.json({ text: data.text, published: false })
}
