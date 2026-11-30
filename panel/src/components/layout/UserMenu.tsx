'use client'

/** CompeteR-TG's user menu. Signing out ends the shared session, so it ends CompeteR-2's too. */

import { useState } from 'react'
import { Menu, Avatar, Text, Group, UnstyledButton, Button } from '@mantine/core'
import { IconLogout, IconChevronDown } from '@tabler/icons-react'
import { createClient } from '@/lib/supabase/client'
import { useCurrentUser } from '@/hooks/useCurrentUser'
import { competerUrl } from '@/lib/competer'

export function UserMenu() {
  const { user, profile, loading } = useCurrentUser()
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
      const competer = competerUrl()
      window.location.assign(competer ? `${competer}/login` : '/login')
    }
  }

  // Signed out (only /extension is reachable then): offer CompeteR's sign-in instead of a menu.
  if (!loading && !user) {
    const competer = competerUrl()
    if (!competer) return null
    const back = typeof window !== 'undefined' ? window.location.href : ''
    return <Button component="a" href={`${competer}/login?next=${encodeURIComponent(back)}`} size="xs" variant="light">Sign in</Button>
  }

  const initials = profile?.display_name
    ? profile.display_name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?'

  return (
    <Menu shadow="md" width={200} position="bottom-end">
      <Menu.Target>
        <UnstyledButton>
          <Group gap="xs">
            <Avatar
              src={profile?.avatar_url}
              alt={profile?.display_name ?? 'User'}
              color="brand"
              radius="xl"
              size="sm"
            >
              {initials}
            </Avatar>
            <Text size="sm" fw={500} visibleFrom="sm">
              {profile?.display_name ?? profile?.email ?? 'User'}
            </Text>
            <IconChevronDown size={14} />
          </Group>
        </UnstyledButton>
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>Account</Menu.Label>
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
