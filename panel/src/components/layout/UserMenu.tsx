'use client'

import { useState } from 'react'
import { ActionIcon, Avatar, Button, Group, Menu, Text, Tooltip, UnstyledButton } from '@mantine/core'
import { IconBook, IconLogin, IconLogout, IconSettings, IconSelector } from '@tabler/icons-react'
import { PanelLink } from './PanelLink'
import { createClient } from '@/lib/supabase/client'
import { useCurrentUser } from '@/hooks/useCurrentUser'
import { competerUrl } from '@/lib/competer'

/**
 * The signed-in user at the bottom of the side panel: picture, name and email,
 * opening Account (CompeteR's Settings), Docs and Sign out. In the collapsed rail, the
 * picture alone. Signing out ends the shared session, so it ends CompeteR-2's
 * too. Signed out (only /extension is reachable then) it is CompeteR's sign-in.
 */
export function UserMenu({ rail = false, onNavigate }: { rail?: boolean; onNavigate?: () => void } = {}) {
  const { user, profile, loading } = useCurrentUser()
  const competer = competerUrl()
  const supabase = createClient()
  const [signingOut, setSigningOut] = useState(false)

  async function handleLogout() {
    setSigningOut(true)
    try {
      // `scope: 'local'` clears the session in this browser without depending on
      // a round trip to Supabase. The default 'global' scope revokes server-side
      // too, and a transient failure there used to leave the whole handler dead:
      // the error was never checked, so the navigation below simply never ran and
      // clicking Sign out did nothing, silently.
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) console.error('[signOut]', error.message)
    } catch (e) {
      console.error('[signOut]', e)
    } finally {
      // A full document load rather than router.push(): middleware then re-reads
      // cookies from scratch instead of deciding on a stale session. It also
      // avoids the push/refresh race that could cancel the navigation.
      // In module mode the session was CompeteR-2's too, so sign-out ends there.
      window.location.assign(competer ? `${competer}/login` : '/login')
    }
  }

  if (!loading && !user) {
    if (!competer) return null
    const back = typeof window !== 'undefined' ? window.location.href : ''
    const href = `${competer}/login?next=${encodeURIComponent(back)}`
    return rail
      ? <Tooltip label="Sign in" withArrow position="right"><ActionIcon component="a" href={href} variant="light" size="lg" aria-label="Sign in"><IconLogin size={20} /></ActionIcon></Tooltip>
      : <Button component="a" href={href} variant="light" fullWidth>Sign in</Button>
  }

  const links = [
    ...(competer ? [{ href: `${competer}/settings`, label: 'Account', icon: IconSettings }] : []),
    { href: '/docs', label: 'Docs', icon: IconBook },
  ]

  const initials = profile?.display_name
    ? profile.display_name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?'

  const name = profile?.display_name ?? profile?.email ?? 'User'
  const avatar = (
    <Avatar src={profile?.avatar_url} alt={name} color="brand" radius="xl" size={rail ? 'md' : 32}>
      {initials}
    </Avatar>
  )

  return (
    <Menu shadow="md" width={210} position={rail ? 'right-end' : 'top-start'} offset={rail ? 10 : 6} withinPortal>
      <Menu.Target>
        {rail ? (
          <Tooltip label={name} withArrow position="right">
            <UnstyledButton aria-label={`Account menu: ${name}`} data-testid="user-menu">{avatar}</UnstyledButton>
          </Tooltip>
        ) : (
          <UnstyledButton className="nav-user" aria-label={`Account menu: ${name}`} data-testid="user-menu">
            <Group gap="sm" wrap="nowrap">
              {avatar}
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text size="sm" fw={500} truncate>{name}</Text>
                {profile?.display_name && profile.email && (
                  <Text size="xs" c="dimmed" truncate>{profile.email}</Text>
                )}
              </div>
              <IconSelector size={14} stroke={1.5} color="var(--text-dim)" />
            </Group>
          </UnstyledButton>
        )}
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>Settings</Menu.Label>
        {links.map(({ href, label, icon: Icon }) => (
          <Menu.Item key={href} component={PanelLink} href={href} leftSection={<Icon size={14} />} onClick={onNavigate}>
            {label}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Item
          color="red"
          disabled={signingOut}
          leftSection={<IconLogout size={14} />}
          onClick={handleLogout}
        >
          {signingOut ? 'Signing out…' : 'Sign out'}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}
