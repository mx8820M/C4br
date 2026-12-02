/**
 * Outbound channel settings for the sites CompeteR doesn't post to natively: X, Reddit and
 * Bluesky (CompeteR-2 #100). They are CompeteR-2's `channel_settings` rows (shared Supabase
 * project, RLS: own rows only), so CompeteR-2 drafts with the same values. LinkedIn's row is
 * edited on CompeteR-2's /voice, never here. Field limits mirror CompeteR-2's
 * src/lib/utils/validate.ts (channelToneObject); change both together.
 */
import { z } from 'zod'

export const EXT_CHANNELS = ['x', 'reddit', 'bluesky'] as const
export type ExtChannel = (typeof EXT_CHANNELS)[number]

/** CompeteR-2's src/lib/languages.ts */
export const LANGUAGES = [
  'English', 'German', 'French', 'Spanish', 'Italian', 'Portuguese',
  'Dutch', 'Polish', 'Swedish', 'Japanese', 'Chinese', 'Korean',
  'Arabic', 'Russian', 'Turkish',
] as const

/** CompeteR-2's src/lib/emoji/policy.ts */
export const DEFAULT_EMOJI_PALETTE = ['🚀', '💡', '✅', '🤝', '📈', '🎯', '🔥', '👏'] as const
export const DEFAULT_EMOJI_MAX = 2
export const MAX_EMOJI_MAX = 10

export const FIELDS = [
  'tone', 'personality', 'posting_style', 'extra_notes', 'language', 'max_word_count',
  'custom_system_prompt', 'emoji_enabled', 'emoji_max', 'emoji_palette',
] as const

const tone = z.object({
  tone: z.string().max(500).optional(),
  personality: z.string().max(500).optional(),
  posting_style: z.string().max(500).optional(),
  extra_notes: z.string().max(1000).optional(),
  language: z.enum(LANGUAGES).optional(),
  max_word_count: z.number().int().min(10).max(5000).nullable().optional(),
  custom_system_prompt: z.string().max(5000).nullable().optional(),
  emoji_enabled: z.boolean().optional(),
  emoji_max: z.number().int().min(0).max(MAX_EMOJI_MAX).optional(),
  emoji_palette: z.array(z.string().min(1).max(16)).max(24).optional(),
}).strict()

/** Only these three channels may be written from the panel; LinkedIn is rejected. */
export const ChannelsBody = z.object({ x: tone.optional(), reddit: tone.optional(), bluesky: tone.optional() }).strict()
export type ChannelsBody = z.infer<typeof ChannelsBody>

/** The rows to upsert: only the fields that were sent, so nothing else is reset. */
export function toUpserts(userId: string, body: ChannelsBody) {
  return EXT_CHANNELS.flatMap((channel) => {
    const sent = body[channel]
    if (!sent) return []
    const fields = Object.fromEntries(FIELDS.filter((f) => sent[f] !== undefined).map((f) => [f, sent[f]]))
    return Object.keys(fields).length ? [{ user_id: userId, channel, ...fields }] : []
  })
}

/** The site's own compose page with the text filled in: the manual path, no extension needed. */
export function composeUrl(channel: ExtChannel, text: string): string {
  const t = encodeURIComponent(text)
  if (channel === 'x') return `https://x.com/intent/tweet?text=${t}`
  if (channel === 'bluesky') return `https://bsky.app/intent/compose?text=${t}`
  return `https://www.reddit.com/submit?selftext=true&text=${t}`
}

/** Platform limits shown next to each channel (the live counter on the site wins). */
export const CHAR_LIMIT: Record<ExtChannel, number | null> = { x: 280, bluesky: 300, reddit: 40_000 }
export const LABEL: Record<ExtChannel, string> = { x: 'X', reddit: 'Reddit', bluesky: 'Bluesky' }
