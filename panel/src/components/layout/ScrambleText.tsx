'use client'

import { useEffect, useState } from 'react'
import { VisuallyHidden } from '@mantine/core'
import { useReducedMotion } from '@mantine/hooks'
import { scrambleDuration, scrambleFrame } from '@/lib/ui/scramble'

/** Frames per second the glyphs change at: fast enough to read as "decoding". */
const FRAME_MS = 32

/**
 * A page name that "decodes" itself when its section opens
 * (src/lib/ui/scramble.ts). `play` is a run id: each new value plays the
 * effect once, after `delay` ms; 0 shows the text as it is. Screen readers and
 * tests always get the real text, and with reduced motion nothing moves.
 */
export function ScrambleText({ text, play, delay = 0 }: { text: string; play: number; delay?: number }) {
  const reduced = useReducedMotion()
  const [frame, setFrame] = useState<string | null>(null)

  useEffect(() => {
    if (!play || reduced) { setFrame(null); return }
    const start = performance.now() + delay
    const end = scrambleDuration(text)
    let raf = 0
    let last = -Infinity
    setFrame('')
    const tick = (now: number) => {
      const elapsed = now - start
      if (elapsed >= end) { setFrame(null); return }
      if (now - last >= FRAME_MS) { last = now; setFrame(elapsed < 0 ? '' : scrambleFrame(text, elapsed)) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [play, delay, text, reduced])

  if (frame === null) return <>{text}</>
  return (
    <>
      <VisuallyHidden>{text}</VisuallyHidden>
      <span aria-hidden className="nav-scramble">{frame || '\u00a0'}</span>
    </>
  )
}
