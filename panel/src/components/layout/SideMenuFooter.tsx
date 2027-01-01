'use client'

import type { ForwardRefExoticComponent, ReactNode } from 'react'
import { ActionIcon, Divider, Group, Indicator, Paper, Skeleton, Stack, Text, Tooltip, UnstyledButton } from '@mantine/core'
import { IconCheck, IconChevronRight, IconKey, IconPlug } from '@tabler/icons-react'
import { AI_PROVIDER_NAMES, ProviderLogo } from './ProviderLogo'
import type { ConnectionState, NavConnections } from '@/lib/nav/connections'

/** One mark in the card. */
export interface Integration {
  id: string
  name: string
  logo: ReactNode
  state: ConnectionState
  /** What the state means here, when the usual words do not fit. */
  note?: string
}

export interface SideMenuFooterProps {
  /** Undefined while loading; null when it could not be read: no card then. */
  ai: NavConnections['ai'] | null | undefined
  integrations: Integration[]
  /** Where the AI key and the integrations are set up; null where that app is not linked. */
  aiHref: string | null
  integrationsHref: string | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  link: ForwardRefExoticComponent<any>
  userMenu: ReactNode
  rail?: boolean
  onNavigate?: () => void
}

const STATE_TEXT: Record<ConnectionState, string> = {
  connected: 'connected',
  reconnect: 'sign in again',
  off: 'not connected',
}

const describe = (i: Integration) => `${i.name}: ${i.note ?? STATE_TEXT[i.state]}`

/** One integration: its mark, a green check once connected, an orange dot when it needs you. */
function IntegrationMark(integration: Integration) {
  const { id, logo, state } = integration
  return (
    <Tooltip label={describe(integration)} withArrow position="top">
      <span className={`nav-integration nav-integration-${state}`} data-testid={`integration-${id}`} data-state={state}>
        {logo}
        {state === 'connected' && <span className="nav-integration-check" aria-hidden><IconCheck size={12} stroke={3.5} /></span>}
        {state === 'reconnect' && <span className="nav-integration-dot" aria-hidden />}
      </span>
    </Tooltip>
  )
}

/**
 * The bottom of the side menu, as in C422 (SidebarFooter.tsx there): the AI the
 * user drafts with (or a nudge to bring a key), the integrations and the
 * user's own menu. In the collapsed rail it shrinks to three icons. The same
 * file in C4tg, C4br's panel and C4ext: change all three.
 */
export function SideMenuFooter({ ai, integrations, aiHref, integrationsHref, link: Link, userMenu, rail = false, onNavigate }: SideMenuFooterProps) {
  const aiName = ai?.hasKey ? AI_PROVIDER_NAMES[ai.provider] : 'Bring your own AI key!'

  if (rail) {
    const allConnected = integrations.length > 0 && integrations.every((i) => i.state === 'connected')
    return (
      <Stack gap="xs" align="center" py="sm" data-testid="nav-footer">
        {ai !== null && <>
        <Tooltip label={ai?.hasKey ? `AI: ${aiName}` : aiName} withArrow position="right">
          <ActionIcon component={Link} href={aiHref ?? '#'} variant="subtle" color="gray" size="lg" aria-label="AI & keys">
            {ai?.hasKey ? <ProviderLogo provider={ai.provider} size={18} /> : <IconKey size={20} stroke={1.5} />}
          </ActionIcon>
        </Tooltip>
        <Tooltip
          label={integrations.length ? integrations.map(describe).join(' · ') : 'Integrations'}
          withArrow position="right" multiline maw={240}
        >
          <Indicator color={allConnected ? 'brand' : 'orange'} size={8} offset={6} disabled={!ai}>
            <ActionIcon component={Link} href={integrationsHref ?? '#'} variant="subtle" color="gray" size="lg" aria-label="Integrations">
              <IconPlug size={20} stroke={1.5} />
            </ActionIcon>
          </Indicator>
        </Tooltip>
        </>}
        {userMenu}
      </Stack>
    )
  }

  return (
    <Stack gap="xs" p="sm" pt="xs" data-testid="nav-footer">
      {ai !== null && <Paper withBorder p={4} className="nav-card">
        {!ai ? (
          <Skeleton height={64} radius="sm" />
        ) : (
          <>
            <UnstyledButton component={Link} href={aiHref ?? '#'} onClick={onNavigate} className="nav-card-row" data-testid="nav-ai">
              <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                {ai.hasKey
                  ? <ProviderLogo provider={ai.provider} size={16} />
                  : <IconKey size={16} stroke={1.6} color="var(--mantine-color-orange-6)" />}
                <Text size="sm" fw={500} truncate>{aiName}</Text>
              </Group>
              <IconChevronRight size={14} stroke={1.5} color="var(--text-dim)" />
            </UnstyledButton>
            <Divider mx="xs" />
            <UnstyledButton component={Link} href={integrationsHref ?? '#'} onClick={onNavigate} className="nav-card-row" data-testid="nav-integrations">
              <Group gap="xs" wrap="nowrap">
                {integrations.map((i) => <IntegrationMark key={i.id} {...i} />)}
              </Group>
              <Group gap={4} wrap="nowrap">
                {integrations.length < 4 && <Text size="xs" c="dimmed">Integrations</Text>}
                <IconChevronRight size={14} stroke={1.5} color="var(--text-dim)" />
              </Group>
            </UnstyledButton>
          </>
        )}
      </Paper>}
      {userMenu}
    </Stack>
  )
}
