import { NextResponse } from 'next/server'
import { badRequest, readBody, requireUser } from '@/lib/auth/session'
import { ChannelsBody, EXT_CHANNELS, toUpserts } from '@/lib/channels'

export const dynamic = 'force-dynamic'

/** The signed-in user's X, Reddit and Bluesky settings (CompeteR-2's channel_settings, RLS). */
export async function GET() {
  const u = await requireUser()
  if (!u.ok) return u.response
  const { data, error } = await u.supabase
    .from('channel_settings')
    .select('channel, tone, personality, posting_style, extra_notes, language, max_word_count, custom_system_prompt, emoji_enabled, emoji_max, emoji_palette')
    .eq('user_id', u.userId)
    .in('channel', [...EXT_CHANNELS])
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}

/** Save what was sent, for X, Reddit and Bluesky only. A field left out keeps its value. */
export async function PUT(request: Request) {
  const u = await requireUser()
  if (!u.ok) return u.response
  const body = await readBody(request)
  if (!body.ok) return body.response
  const parsed = ChannelsBody.safeParse(body.body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  const upserts = toUpserts(u.userId, parsed.data)
  if (!upserts.length) return badRequest('Nothing to save.')
  const { error } = await u.supabase.from('channel_settings').upsert(upserts, { onConflict: 'user_id,channel' })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
