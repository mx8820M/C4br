/**
 * The side panel's "decode" effect: when Commenting, Outreach or Inbound
 * opens, each page name types itself in from the left, and the few
 * characters ahead of the settled part flicker as random glyphs until each
 * settles on its real letter.
 *
 * Character i appears (as a glyph) at i × step ms and settles at lead + i × step ms.
 * Spaces stay spaces. Pure, so the frames can be tested; the component is
 * src/components/layout/ScrambleText.tsx.
 */

export const SCRAMBLE_GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz0123456789#%&*+=<>/[]{}'

export interface ScrambleTiming {
  /** How long a character flickers before it settles, ms. */
  lead: number
  /** The gap between one character and the next, ms. */
  step: number
}

export const SCRAMBLE_TIMING: ScrambleTiming = { lead: 90, step: 18 }

/** How long the whole label takes to settle, ms. */
export function scrambleDuration(text: string, timing: ScrambleTiming = SCRAMBLE_TIMING): number {
  return text.length === 0 ? 0 : timing.lead + (text.length - 1) * timing.step
}

/** The label `elapsed` ms after it started. Negative: nothing shown yet. */
export function scrambleFrame(
  text: string,
  elapsed: number,
  rand: () => number = Math.random,
  timing: ScrambleTiming = SCRAMBLE_TIMING,
): string {
  if (elapsed >= scrambleDuration(text, timing)) return text
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const appears = i * timing.step
    if (elapsed < appears) break
    const ch = text[i]
    if (ch === ' ' || elapsed >= appears + timing.lead) out += ch
    else out += SCRAMBLE_GLYPHS[Math.floor(rand() * SCRAMBLE_GLYPHS.length) % SCRAMBLE_GLYPHS.length]
  }
  return out
}
