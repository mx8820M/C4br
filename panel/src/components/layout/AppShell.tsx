'use client'

import {
  AppShell as MantineAppShell, Burger, Group, Text, ActionIcon, ScrollArea,
  useMantineColorScheme, useComputedColorScheme,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { IconSun, IconMoon } from '@tabler/icons-react'
import { Sidebar } from './Sidebar'
import { UserMenu } from './UserMenu'
import { AuthProvider } from '@/components/providers/AuthProvider'

/** CompeteR-TG's shell (itself CompeteR-2's, without the onboarding modal). */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [opened, { toggle, close }] = useDisclosure()
  const pathname = usePathname()
  // On a phone the menu covers the page: close it once the user has picked where to go.
  useEffect(() => { close() }, [pathname, close])
  const { setColorScheme } = useMantineColorScheme()
  const computed = useComputedColorScheme('light', { getInitialValueInEffect: true })

  return (
    <AuthProvider>
      <MantineAppShell
        header={{ height: 60 }}
        navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !opened } }}
        padding="md"
      >
        <MantineAppShell.Header>
          <Group h="100%" px="md" justify="space-between">
            <Group gap="xs">
              <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
              <span className="brand-mark" aria-hidden />
              <Text fw={600} size="sm" style={{ fontFamily: 'var(--font-mono), monospace', letterSpacing: '0.02em' }}>
                Compete<Text span c="brand.6" inherit>R</Text>
                <Text span c="brandCyan.6" inherit>·Ext</Text>
              </Text>
            </Group>
            <Group gap="xs">
              <ActionIcon
                variant="subtle" color="gray" aria-label="Toggle color scheme"
                onClick={() => setColorScheme(computed === 'light' ? 'dark' : 'light')}
              >
                {computed === 'light' ? <IconMoon size={18} /> : <IconSun size={18} />}
              </ActionIcon>
              <UserMenu />
            </Group>
          </Group>
        </MantineAppShell.Header>

        <MantineAppShell.Navbar style={{ borderRight: '1px solid var(--surface-border)' }}>
          <MantineAppShell.Section grow component={ScrollArea} type="auto">
            <Sidebar onNavigate={close} />
          </MantineAppShell.Section>
        </MantineAppShell.Navbar>

        <MantineAppShell.Main>{children}</MantineAppShell.Main>
      </MantineAppShell>
    </AuthProvider>
  )
}
