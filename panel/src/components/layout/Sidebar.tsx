'use client'

import useSWR from 'swr'
import { PanelLink } from './PanelLink'
import { AppSwitch } from './AppSwitch'
import { SideMenu } from './SideMenu'
import { useNavSummary } from '@/hooks/useNavSummary'
import { navCountFor } from '@/lib/nav/counts'
import { ADMIN_MENU, MENU } from '@/lib/nav/menu'

/** The side menu of both apps on ext.competer.xyz; its pages are src/lib/nav/menu.ts. */
export function Sidebar({ onNavigate, rail, onToggleRail }: { onNavigate?: () => void; rail?: boolean; onToggleRail?: () => void } = {}) {
  // The link only: /admin and every /api/admin route check ADMIN_EMAILS themselves.
  const { data: me } = useSWR<{ is_admin?: boolean }>('/api/me', (url: string) => fetch(url).then((r) => (r.ok ? r.json() : {})))
  const summary = useNavSummary()
  return (
    <SideMenu
      groups={me?.is_admin ? [...MENU, ADMIN_MENU] : MENU}
      // The other app's pages need a full page load (Next's router only knows this app's).
      link={PanelLink}
      countFor={(href) => navCountFor(href, summary)}
      appSwitch={(vertical) => <AppSwitch onNavigate={onNavigate} vertical={vertical} />}
      onNavigate={onNavigate} rail={rail} onToggleRail={onToggleRail}
    />
  )
}
