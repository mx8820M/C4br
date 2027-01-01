'use client'

import { ActionIcon, Group, Stack, Tooltip } from '@mantine/core'
import { IconBrandLinkedin, IconBrandTelegram, IconPuzzle, IconRobot, IconVideo } from '@tabler/icons-react'
import { competerUrl } from '@/lib/competer'
import { videoUrl } from '@/lib/video-url'
import { PanelLink } from './PanelLink'

/** The agents (C4L1), first in every app switch; NEXT_PUBLIC_AGENT_URL overrides it. */
const DEFAULT_AGENT_URL = 'https://agent.competer.xyz'

/**
 * The switch between CompeteR's apps, as in CompeteR-2 and CompeteR-TG: the
 * robot for the agents (C4L1, always linked), LinkedIn (CompeteR-2), Telegram
 * (CompeteR-TG), the camera for Instagram videos (C4vid, only once its address is
 * set) and the puzzle piece, the browsers' own extension icon, for this panel
 * (highlighted). LinkedIn and Telegram need their URLs; without them (local
 * development) they are shown disabled. `vertical`: stacked, for the collapsed rail.
 */
export function AppSwitch({ onNavigate, vertical = false }: { onNavigate?: () => void; vertical?: boolean }) {
  const agent = competerUrl(process.env.NEXT_PUBLIC_AGENT_URL) ?? DEFAULT_AGENT_URL
  const competer = competerUrl()
  const tg = competerUrl(process.env.NEXT_PUBLIC_COMPETER_TG_URL)
  const video = videoUrl()
  const Wrap = vertical ? Stack : Group
  const side = vertical ? 'right' : 'bottom'
  const other = (label: string, href: string | null, icon: React.ReactNode, aria: string) => (
    <Tooltip label={href ? label : `${label} (not connected in this setup)`} withArrow position={side}>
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
    <Wrap gap={4} align="center" wrap="nowrap" data-testid="app-switch">
      {other('Agents: C4L1', `${agent}/`, <IconRobot size={20} stroke={1.5} />, 'Open the agents (C4L1)')}
      {other('LinkedIn: CompeteR', competer && `${competer}/dashboard`, <IconBrandLinkedin size={20} stroke={1.5} />, 'Open CompeteR for LinkedIn')}
      {other('Telegram: CompeteR-TG', tg && `${tg}/dashboard`, <IconBrandTelegram size={20} stroke={1.5} />, 'Open CompeteR for Telegram')}
      {video && other('Instagram videos: C4vid', `${video}/`, <IconVideo size={20} stroke={1.5} />, 'Open CompeteR for Instagram videos')}
      <Tooltip label="Browser extension (you are here)" withArrow position={side}>
        <ActionIcon component={PanelLink} href="/dashboard" onClick={onNavigate} aria-label="Browser extension panel, current app" aria-current="page" variant="light" color="brandCyan" size="lg">
          <IconPuzzle size={20} stroke={1.5} />
        </ActionIcon>
      </Tooltip>
    </Wrap>
  )
}
