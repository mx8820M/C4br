'use client'

import {
  AppShell as MantineAppShell, Burger, Group, Text, ActionIcon, ScrollArea,
  useMantineColorScheme, useComputedColorScheme,
} from '@mantine/core'
import { useDisclosure, useLocalStorage, useMediaQuery } from '@mantine/hooks'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { IconSun, IconMoon } from '@tabler/icons-react'
import { Sidebar } from './Sidebar'
import { SidebarFooter } from './SidebarFooter'
import { AuthProvider } from '@/components/providers/AuthProvider'

/** CompeteR-TG's shell (itself CompeteR-2's, without the onboarding modal). Mirrored byte for byte in C4br and C4ext. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [opened, { toggle, close }] = useDisclosure()
  const pathname = usePathname()
  // On a phone the menu covers the page: close it once the user has picked where to go.
  useEffect(() => { close() }, [pathname, close])
  const { setColorScheme } = useMantineColorScheme()
  const computed = useComputedColorScheme('light', { getInitialValueInEffect: true })
  // Desktop only: the menu can collapse to an icon rail, remembered per browser.
  // On a phone it is the burger's drawer.
  const [collapsed, setCollapsed] = useLocalStorage({ key: 'c4ext-nav-collapsed', defaultValue: false })
  const desktop = useMediaQuery('(min-width: 48em)', true)
  const rail = collapsed && desktop

  return (
    <AuthProvider>
      <MantineAppShell
        header={{ height: 60 }}
        navbar={{ width: rail ? 64 : 264, breakpoint: 'sm', collapsed: { mobile: !opened } }}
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
                {/* Both icons, CSS shows one: the server can't know a saved dark scheme. */}
                <IconMoon size={16} className="mantine-dark-hidden" />
                <IconSun size={16} className="mantine-light-hidden" />
              </ActionIcon>
            </Group>
          </Group>
        </MantineAppShell.Header>

        <MantineAppShell.Navbar className="nav-panel" style={{ borderRight: '1px solid var(--surface-border)' }}>
          <MantineAppShell.Section grow component={ScrollArea} type="auto" scrollbarSize={6}>
            <Sidebar onNavigate={close} rail={rail} onToggleRail={desktop ? () => setCollapsed(!collapsed) : undefined} />
          </MantineAppShell.Section>
          {/* The AI & integrations card and the user's menu stay in view below the scrolling menu. */}
          <MantineAppShell.Section style={{ borderTop: '1px solid var(--surface-border)' }}>
            <SidebarFooter rail={rail} onNavigate={close} />
          </MantineAppShell.Section>
        </MantineAppShell.Navbar>

        <MantineAppShell.Main>{children}</MantineAppShell.Main>
      </MantineAppShell>
    </AuthProvider>
  )
}
