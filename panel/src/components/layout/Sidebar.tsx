'use client'

import { NavLink, Stack, Text } from '@mantine/core'
import useSWR from 'swr'
import { IconActivity, IconAdjustments, IconInbox, IconSend, IconLayoutDashboard, IconMessageQuestion, IconPuzzle, IconRadar, IconShieldLock, IconStar, IconTarget, IconVocabulary, type Icon } from '@tabler/icons-react'
import { usePathname } from 'next/navigation'
import { PanelLink } from './PanelLink'
import { AppSwitch } from './AppSwitch'

interface NavItem {
  href: string
  label: string
  icon: Icon
}

/**
 * CompeteR-TG's side menu, with this panel's pages. "Promote this post" (/actions/new?source=competer2…)
 * is opened from CompeteR-2. The menu lists the pages of both apps on ext.competer.xyz (C4br and
 * C4ext, src/lib/panel-apps.ts); mirrored byte for byte in both repositories.
 */
const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Workspace',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: IconLayoutDashboard },
      { href: '/actions', label: 'Outbound', icon: IconSend },
      { href: '/channels', label: 'Channels', icon: IconAdjustments },
      { href: '/sources', label: 'Sources', icon: IconRadar },
      { href: '/signals', label: 'Signals', icon: IconTarget },
      { href: '/qa', label: 'Q&A', icon: IconMessageQuestion },
      { href: '/activity', label: 'Activity', icon: IconActivity },
      { href: '/extension', label: 'Extension', icon: IconPuzzle },
    ],
  },
]

const adminGroup = {
  label: 'Admin',
  items: [
    { href: '/admin/site-policy', label: 'Site policy', icon: IconShieldLock },
    { href: '/admin/destinations', label: 'Destinations', icon: IconStar },
    { href: '/admin/proposals', label: 'Proposals', icon: IconInbox },
    { href: '/admin/qa-variants', label: 'Q&A variants', icon: IconVocabulary },
  ],
}

const LINK_STYLE = { borderRadius: 8, fontFamily: 'var(--font-mono), monospace', fontSize: 13 }

export function Sidebar({ onNavigate }: { onNavigate?: () => void } = {}) {
  const pathname = usePathname()
  // The link only: /admin and every /api/admin route check ADMIN_EMAILS themselves.
  const { data: me } = useSWR<{ is_admin?: boolean }>('/api/me', (url: string) => fetch(url).then((r) => (r.ok ? r.json() : {})))
  const groups = me?.is_admin ? [...navGroups, adminGroup] : navGroups
  return (
    <Stack gap={0} p="md">
      <AppSwitch onNavigate={onNavigate} />
      {groups.map((group) => (
        <Stack key={group.label} gap={2} mb="sm">
          <Text className="mono-label" px="sm" mb={2}>{group.label}</Text>
          {group.items.map(({ href, label, icon: Icon }) => (
            <NavLink
              key={href}
              // The other app's pages need a full page load (Next's router only knows this app's).
              component={PanelLink}
              href={href}
              onClick={onNavigate}
              label={label}
              leftSection={<Icon size={18} stroke={1.5} />}
              active={pathname === href || pathname.startsWith(`${href}/`)}
              variant="light"
              style={LINK_STYLE}
            />
          ))}
        </Stack>
      ))}
    </Stack>
  )
}
