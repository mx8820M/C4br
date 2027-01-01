import { describe, it, expect } from 'vitest'
import { SCRAMBLE_GLYPHS, scrambleDuration, scrambleFrame } from './scramble'

const timing = { lead: 90, step: 18 }
const glyph = () => 0 // always SCRAMBLE_GLYPHS[0]

describe('scrambleFrame', () => {
  it('shows nothing before it starts, and the real text once done', () => {
    expect(scrambleFrame('Keywords', -10, glyph, timing)).toBe('')
    expect(scrambleFrame('Keywords', scrambleDuration('Keywords', timing), glyph, timing)).toBe('Keywords')
    expect(scrambleFrame('Keywords', Infinity, glyph, timing)).toBe('Keywords')
  })

  it('settles from the left while the next characters flicker', () => {
    // At 126 ms: characters 0–2 have settled (90, 108, 126), 3–7 flicker (appeared at 54…126).
    const g = SCRAMBLE_GLYPHS[0]
    expect(scrambleFrame('Keywords', 126, glyph, timing)).toBe(`Key${g.repeat(5)}`)
    // At 40 ms only characters 0–2 have appeared, none settled.
    expect(scrambleFrame('Keywords', 40, glyph, timing)).toBe(g.repeat(3))
  })

  it('keeps spaces as spaces', () => {
    const frame = scrambleFrame('Draft comments', 100, glyph, timing)
    expect(frame[5]).toBe(' ')
    expect(frame.startsWith('D')).toBe(true)
  })

  it('never grows past the real text, and each frame is a prefix in length', () => {
    const text = 'Direct messages'
    for (let t = 0; t <= scrambleDuration(text, timing); t += 7) {
      expect(scrambleFrame(text, t, Math.random, timing).length).toBeLessThanOrEqual(text.length)
    }
  })

  it('takes under half a second for the longest page name', () => {
    expect(scrambleDuration('Direct messages')).toBeLessThan(500)
    expect(scrambleDuration('')).toBe(0)
  })
})
