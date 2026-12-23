'use client'

import { ActionIcon, Group, Tooltip } from '@mantine/core'
import { IconBrandLinkedin, IconBrandTelegram, IconPuzzle, IconRobot } from '@tabler/icons-react'
import { competerUrl } from '@/lib/competer'
import { PanelLink } from './PanelLink'

/** The agents (C4L1), first in every app switch; NEXT_PUBLIC_AGENT_URL overrides it. */
const DEFAULT_AGENT_URL = 'https://agent.competer.xyz'

/**
 * The switch between CompeteR's apps, as in CompeteR-2 and CompeteR-TG: the
 * robot for the agents (C4L1, always linked), LinkedIn (CompeteR-2), Telegram
 * (CompeteR-TG) and the puzzle piece, the browsers' own extension icon, for this
 * panel (highlighted). LinkedIn and Telegram need their URLs; without them
 * (local development) they are shown disabled.
 */
export function AppSwitch({ onNavigate }: { onNavigate?: () => void }) {
  const agent = competerUrl(process.env.NEXT_PUBLIC_AGENT_URL) ?? DEFAULT_AGENT_URL
  const competer = competerUrl()
  const tg = competerUrl(process.env.NEXT_PUBLIC_COMPETER_TG_URL)
  const other = (label: string, href: string | null, icon: React.ReactNode, aria: string) => (
    <Tooltip label={href ? label : `${label} (not connected in this setup)`} withArrow position="bottom">
      <ActionIcon
        component="a"
        href={href ?? undefined}
        aria-label={aria}
        aria-disabled={!href}
        data-disabled={!href || undefined}
        onClick={(e: React.MouseEvent) => { if (!href) e.preventDefault() }}
        variant="subtle"
        color="gray"
        size="lg"
      >
        {icon}
      </ActionIcon>
    </Tooltip>
  )
  return (
    <Group gap={6} px="sm" mb="md" data-testid="app-switch">
      {other('Agents: C4L1', `${agent}/`, <IconRobot size={20} stroke={1.5} />, 'Open the agents (C4L1)')}
      {other('LinkedIn: CompeteR', competer && `${competer}/dashboard`, <IconBrandLinkedin size={20} stroke={1.5} />, 'Open CompeteR for LinkedIn')}
      {other('Telegram: CompeteR-TG', tg && `${tg}/dashboard`, <IconBrandTelegram size={20} stroke={1.5} />, 'Open CompeteR for Telegram')}
      <Tooltip label="Browser extension (you are here)" withArrow position="bottom">
        <ActionIcon component={PanelLink} href="/dashboard" onClick={onNavigate} aria-label="Browser extension panel, current app" aria-current="page" variant="light" color="brandCyan" size="lg">
          <IconPuzzle size={20} stroke={1.5} />
        </ActionIcon>
      </Tooltip>
    </Group>
  )
}
