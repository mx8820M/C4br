/**
 * Drafting one item for one destination, with the user's own AI key (shared `profiles`).
 * The prompt is built here so it can be tested; the model call is in the API route.
 */
import type { ActionChannel } from '@/types/database'
import { bodyLimit, takesTitle } from './index'

export interface DraftContext {
  source: 'competer2_priority' | 'competer2_seed' | 'thread' | 'manual'
  sourceText: string
  channel: ActionChannel
  host: string
  community: string | null
  /** The channel's writing style: CompeteR-2's channel_settings (X, Reddit, Bluesky) or the user's own channel. */
  style: { language?: string | null; tone?: string | null; personality?: string | null; posting_style?: string | null; notes?: string | null; max_word_count?: number | null; custom_system_prompt?: string | null; emoji_enabled?: boolean | null; emoji_max?: number | null }
  /** The place's rules: a curated summary, the user's notes, or what the extension read on the page. */
  rules: string | null
}

const PLACE: Record<ActionChannel, string> = { x: 'X (Twitter)', reddit: 'Reddit', bluesky: 'Bluesky', own: 'an online community' }

export function buildDraftPrompt(c: DraftContext): { system: string; userMessage: string } {
  const limit = bodyLimit(c.channel)
  const title = takesTitle(c.channel, c.source)
  const s = c.style
  const lines = [
    c.source === 'thread'
      ? 'You write a reply to a thread for the user, in their own voice. Answer the question asked; mention the user\'s own work only if it genuinely helps, and say plainly that it is theirs.'
      : 'You adapt the user\'s own post for another place, in their own voice. Keep every fact; add none.',
    `The place: ${PLACE[c.channel]} (${c.host}${c.community ? `, ${c.community}` : ''}).`,
    'Write like a member of that place, not like an advert: no hype, no clickbait, no hashtag lists, no asking for votes or likes.',
    limit ? `The text must stay under ${limit} characters.` : '',
    s.max_word_count ? `At most ${s.max_word_count} words.` : '',
    s.language ? `Write in ${s.language}.` : '',
    s.tone ? `Tone: ${s.tone}.` : '',
    s.personality ? `Personality: ${s.personality}.` : '',
    s.posting_style ? `Style: ${s.posting_style}.` : '',
    s.emoji_enabled ? `At most ${s.emoji_max ?? 2} emoji.` : 'No emoji.',
    s.notes ? `The user's notes for this place: ${s.notes}` : '',
    c.rules ? `The place's rules, which the text must follow:\n${c.rules.slice(0, 4000)}` : '',
    s.custom_system_prompt ? `\nThe user's own instructions:\n${s.custom_system_prompt}` : '',
    '',
    title
      ? 'Reply with JSON only: {"title": "<a plain title under 300 characters>", "text": "<the body>"}.'
      : 'Reply with JSON only: {"text": "<the text>"}.',
  ]
  return {
    system: lines.filter((l) => l !== '').join('\n'),
    userMessage: `${c.source === 'thread' ? 'The thread' : 'The post'}:\n\n${c.sourceText.slice(0, 20_000)}`,
  }
}

/** Read the model's JSON reply; a plain-text reply is taken as the body. Never throws. */
export function parseDraft(raw: string, channel: ActionChannel, source?: string): { title: string | null; text: string } {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  let title: string | null = null
  let text = trimmed
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start !== -1 && end > start) {
    try {
      const j = JSON.parse(trimmed.slice(start, end + 1)) as { title?: unknown; text?: unknown }
      if (typeof j.text === 'string') text = j.text
      if (typeof j.title === 'string') title = j.title
    } catch {
      // not JSON: keep the plain text
    }
  }
  if (!takesTitle(channel, source)) title = null
  return { title: title ? title.trim().slice(0, 300) : null, text: text.trim().slice(0, 40_000) }
}
