'use client'

import { IconPuzzle } from '@tabler/icons-react'
import { PanelLink } from './PanelLink'
import { UserMenu } from './UserMenu'
import { INTEGRATION_NAMES, IntegrationLogo, type IntegrationId } from './ProviderLogo'
import { SideMenuFooter, type Integration } from './SideMenuFooter'
import { useCurrentUser } from '@/hooks/useCurrentUser'
import { useNavSummary } from '@/hooks/useNavSummary'
import { useExtension } from '@/lib/c4br/useExtension'
import { competerUrl } from '@/lib/competer'

const ORDER: IntegrationId[] = ['linkedin', 'telegram', 'apify']

const EXTENSION: Record<'checking' | 'missing' | 'off' | 'ready', Pick<Integration, 'state' | 'note'>> = {
  checking: { state: 'off', note: 'looking for it…' },
  missing:  { state: 'off', note: 'not found in this browser' },
  off:      { state: 'reconnect', note: 'turned off in its popup' },
  ready:    { state: 'connected', note: 'installed in this browser' },
}

/**
 * The card at the bottom of the menu: the connected AI, this browser's
 * extension, and the integrations set up in CompeteR. Keys live in CompeteR's
 * Settings, so both rows lead there. Signed out (/extension), only the sign-in.
 */
export function SidebarFooter({ rail, onNavigate }: { rail?: boolean; onNavigate?: () => void }) {
  const { user, loading } = useCurrentUser()
  const s = useNavSummary()
  const { state } = useExtension()
  const competer = competerUrl()
  const signedOut = !loading && !user
  return (
    <SideMenuFooter
      ai={signedOut ? null : s && s.ai}
      integrations={[
        { id: 'extension', name: 'Browser extension', logo: <IconPuzzle size={16} />, ...EXTENSION[state.status] },
        ...ORDER.flatMap((id) => {
          const connection = s?.integrations[id]
          return connection ? [{ id, name: INTEGRATION_NAMES[id], logo: <IntegrationLogo id={id} size={16} />, state: connection }] : []
        }),
      ]}
      aiHref={competer && `${competer}/settings?tab=keys`} integrationsHref={competer && `${competer}/settings?tab=integrations`} link={PanelLink}
      userMenu={<UserMenu rail={rail} onNavigate={onNavigate} />} rail={rail} onNavigate={onNavigate}
    />
  )
}
