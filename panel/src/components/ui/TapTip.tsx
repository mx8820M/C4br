'use client'

import { useEffect, useRef, useState, type PointerEvent, type FocusEvent, type ReactNode } from 'react'
import { Tooltip } from '@mantine/core'

/**
 * What opens and closes a tooltip for everyone: a mouse over it, keyboard
 * focus, and a tap. Mantine's own touch event shows nothing on a
 * tap (tested on a touch screen), so the tooltip is opened by hand.
 * InfoTip (the ⓘ) and TapTip (any text or tag) share it.
 */
export function useTapTip<T extends HTMLElement>() {
  const [opened, setOpened] = useState(false)
  const ref = useRef<T>(null)

  // Listens only while it is open: a tap elsewhere or Escape closes it.
  useEffect(() => {
    if (!opened) return
    const away = (e: globalThis.PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpened(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpened(false) }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [opened])

  return {
    opened,
    target: {
      ref,
      onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') setOpened(true) },
      onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') setOpened(false) },
      onFocus: (e: FocusEvent<T>) => { if (e.currentTarget.matches(':focus-visible')) setOpened(true) },
      onBlur: () => setOpened(false),
      onClick: () => setOpened(true),
    },
  }
}

interface TapTipProps {
  /** The explanation; without one the children are shown as they are. */
  label: ReactNode
  children: ReactNode
  maw?: number
  'data-testid'?: string
}

/**
 * A tooltip on a score, a date or a switched-off button that also opens on a
 * tap. For the longer explanation beside a title use InfoTip, and never hide a
 * cost, a risk or an error in either (.claude/rules/ui.md, 4.3).
 */
export function TapTip({ label, children, maw = 280, 'data-testid': testId }: TapTipProps) {
  const { opened, target } = useTapTip<HTMLSpanElement>()
  if (!label) return <>{children}</>
  return (
    <Tooltip label={label} opened={opened} withArrow multiline maw={`min(${maw}px, calc(100vw - 32px))`}>
      <span {...target} className="tap-tip" tabIndex={0} data-testid={testId}>{children}</span>
    </Tooltip>
  )
}
