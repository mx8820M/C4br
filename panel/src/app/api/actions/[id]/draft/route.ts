import { NextResponse } from 'next/server'
import { z } from 'zod'
import { badRequest, readBody, requireUser } from '@/lib/auth/session'
import { ACTION_COLUMNS } from '@/lib/actions'
import { completeAI } from '@/lib/ai/adapter'
import { NO_KEY_MESSAGE, getAIConfig } from '@/lib/ai/config'
import { buildDraftPrompt, parseDraft, type DraftContext } from '@/lib/actions/draft'
import type { Action } from '@/types/database'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const Id = z.string().uuid()
/** Optional: the place's rules as the extension read them on the page (sent only by the user's click). */
const Body = z.object({ rules: z.string().max(4000).nullable().optional() }).strict()

/**
 * Write (or rewrite) the draft for this one destination, with the user's own AI key from the
 * shared `profiles` row. Needs CompeteR-2's ENCRYPTION_SECRET at runtime to open the key.
 * The new text replaces the draft, so any approval is forgotten.
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const u = await requireUser()
  if (!u.ok) return u.response
  if (!Id.safeParse(params.id).success) return badRequest('Unknown item')
  const raw = await readBody(request)
  const parsed = Body.safeParse(raw.ok ? raw.body : {})
  if (!parsed.success) return badRequest(parsed.error.issues[0]!.message)
  if (!process.env.ENCRYPTION_SECRET) return NextResponse.json({ error: 'Drafting is not set up on this server yet (ENCRYPTION_SECRET).' }, { status: 503 })

  const { data: row } = await u.supabase.from('ext_actions').select(ACTION_COLUMNS).eq('id', params.id).maybeSingle()
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const a = row as unknown as Action
  if (!a.source_text?.trim()) return badRequest('There is nothing to draft from: paste the post or thread first.')

  const { data: profile } = await u.supabase.from('profiles').select('ai_provider, claude_api_key, openai_api_key, deepseek_api_key').eq('id', u.userId).maybeSingle()
  const config = getAIConfig(profile)
  if (!config) return badRequest(NO_KEY_MESSAGE)

  // The writing style and the place's rules.
  let style: DraftContext['style'] = {}
  const rules: string[] = []
  if (a.channel === 'own' && a.channel_id) {
    const { data: ch } = await u.supabase.from('ext_channels').select('language, tone, notes, destination_id').eq('id', a.channel_id).maybeSingle()
    if (ch) {
      style = { language: ch.language, tone: ch.tone, notes: ch.notes }
      if (ch.destination_id) {
        const { data: d } = await u.supabase.from('ext_destinations').select('rules_summary').eq('id', ch.destination_id).maybeSingle()
        if (d?.rules_summary) rules.push(d.rules_summary)
      }
    }
  } else if (a.channel !== 'own') {
    const { data: cs } = await u.supabase
      .from('channel_settings')
      .select('language, tone, personality, posting_style, extra_notes, max_word_count, custom_system_prompt, emoji_enabled, emoji_max')
      .eq('user_id', u.userId)
      .eq('channel', a.channel)
      .maybeSingle()
    if (cs) style = { ...cs, notes: cs.extra_notes }
  }
  if (parsed.data.rules) rules.push(parsed.data.rules)

  const prompt = buildDraftPrompt({
    source: a.source, sourceText: a.source_text, channel: a.channel, host: a.host, community: a.community, style, rules: rules.join('\n\n') || null,
  })
  let reply: string
  try {
    reply = await completeAI(config, prompt, 1500)
  } catch (e) {
    return NextResponse.json({ error: `Your AI provider answered: ${e instanceof Error ? e.message : String(e)}` }, { status: 502 })
  }
  const draft = parseDraft(reply, a.channel, a.source)
  if (!draft.text) return NextResponse.json({ error: 'The model returned no text. Try again.' }, { status: 502 })
  const { data, error } = await u.supabase.from('ext_actions').update({ title: draft.title, text: draft.text }).eq('id', a.id).select(ACTION_COLUMNS).single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
