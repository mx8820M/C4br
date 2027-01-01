'use client'

import type { ReactNode } from 'react'
import { ActionIcon, Tooltip } from '@mantine/core'
import { IconInfoCircle } from '@tabler/icons-react'
import { useTapTip } from './TapTip'

interface InfoTipProps {
  /** The explanation. Plain text: a tooltip closes before anyone can click in it. */
  children: ReactNode
  /** What a screen reader calls the button. */
  label?: string
  width?: number
  'data-testid'?: string
}

/**
 * The ⓘ beside a title or a label: the longer explanation, on hover, keyboard
 * focus and tap. Never the only place for a cost, a risk to the account, an
 * error, or "this sends by itself": those stay on the page (.claude/rules/ui.md).
 */
export function InfoTip({ children, label = 'More about this', width = 300, 'data-testid': testId }: InfoTipProps) {
  const { opened, target } = useTapTip<HTMLButtonElement>()

  return (
    <Tooltip label={children} opened={opened} withArrow multiline w={width} maw="calc(100vw - 32px)">
      <ActionIcon
        {...target} className="info-tip" variant="subtle" color="gray" size="xs" aria-label={label} data-testid={testId}
        // In a label, the click would also reach the field the label belongs to.
        onClick={(e) => { e.preventDefault(); target.onClick() }}
      >
        <IconInfoCircle size={14} />
      </ActionIcon>
    </Tooltip>
  )
}
