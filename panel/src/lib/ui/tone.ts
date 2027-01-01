/**
 * One colour per meaning, for tags, notices and state dots. A colour never
 * stands alone: the tag says the state in words (.claude/rules/ui.md, 5.5).
 */
export type Tone = 'good' | 'warning' | 'bad' | 'info' | 'neutral'

export const TONE_COLOR: Record<Tone, string> = {
  good:    'teal',
  warning: 'orange',
  bad:     'red',
  info:    'blue',
  neutral: 'gray',
}

/**
 * How a 0–100 score looks: strong, light, grey. A low score is not a fault, so
 * it is never red. Where "high" starts is each feature's own decision.
 */
export function scoreLook(score: number, high: number, fair: number): { color: string; variant: 'filled' | 'light' } {
  if (score >= high) return { color: TONE_COLOR.good, variant: 'filled' }
  if (score >= fair) return { color: TONE_COLOR.good, variant: 'light' }
  return { color: TONE_COLOR.neutral, variant: 'light' }
}

/** How sure the app is of a guess: only a low one asks for a second look. */
export const CONFIDENCE_COLOR: Record<string, string> = {
  low:    TONE_COLOR.warning,
  medium: TONE_COLOR.neutral,
  high:   TONE_COLOR.good,
}
