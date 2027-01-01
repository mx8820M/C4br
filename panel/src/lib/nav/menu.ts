import {
  IconActivity, IconAdjustments, IconInbox, IconLayoutDashboard, IconMessageQuestion, IconPencilShare, IconPuzzle, IconRadar, IconSend, IconShieldLock,
  IconStar, IconTarget, IconVocabulary, IconWorldSearch,
} from '@tabler/icons-react'
import type { MenuGroup } from '@/components/layout/SideMenu'

/**
 * The menu of ext.competer.xyz: the pages of both apps (C4br and C4ext,
 * src/lib/panel-apps.ts), mirrored byte for byte in both repositories. "Promote
 * this post" (/actions/new?source=competer2…) is opened from CompeteR-2.
 */
export const MENU: MenuGroup[] = [
  {
    label: 'Workspace',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: IconLayoutDashboard },
      { href: '/qa', label: 'Q&A', icon: IconMessageQuestion },
    ],
  },
  {
    label: 'Engage',
    items: [
      {
        href: '#post', label: 'Post', icon: IconPencilShare,
        children: [
          { href: '/actions', label: 'Outbound', icon: IconSend },
          { href: '/channels', label: 'Channels', icon: IconAdjustments },
          { href: '/activity', label: 'Activity', icon: IconActivity },
        ],
      },
      {
        href: '#discover', label: 'Discover', icon: IconWorldSearch,
        children: [
          { href: '/sources', label: 'Sources', icon: IconRadar },
          { href: '/signals', label: 'Signals', icon: IconTarget },
        ],
      },
    ],
  },
  { label: 'Settings', items: [{ href: '/extension', label: 'Extension', icon: IconPuzzle }] },
]

export const ADMIN_MENU: MenuGroup = {
  label: 'Admin',
  items: [
    { href: '/admin/site-policy', label: 'Site policy', icon: IconShieldLock },
    { href: '/admin/destinations', label: 'Destinations', icon: IconStar },
    { href: '/admin/proposals', label: 'Proposals', icon: IconInbox },
    { href: '/admin/qa-variants', label: 'Q&A variants', icon: IconVocabulary },
  ],
}
