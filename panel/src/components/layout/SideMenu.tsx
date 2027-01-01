'use client'

import { useEffect, useRef, useState, type ForwardRefExoticComponent, type ReactNode } from 'react'
import { ActionIcon, Divider, Group, Indicator, Menu, NavLink, Stack, Text, Tooltip } from '@mantine/core'
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand, type Icon } from '@tabler/icons-react'
import { usePathname } from 'next/navigation'
import { ScrambleText } from './ScrambleText'
import { formatNavCount, type NavCount } from '@/lib/nav/count'
import { SCRAMBLE_TIMING } from '@/lib/ui/scramble'

/**
 * C422's side menu (src/components/layout/Sidebar.tsx there) as one component
 * for the smaller apps: sections that open with the "decode" effect, numbers at
 * the end of a row, and a narrow rail of icons. The app hands in its pages,
 * its link component and its app switch. The same file in C4tg, C4br's panel
 * and C4ext: change all three.
 */
export interface MenuItem {
  href: string
  label: string
  icon: Icon
  /** Match the route exactly instead of by prefix. */
  exact?: boolean
  /** Pages of a collapsible section. Its own `href` is only its key. */
  children?: MenuItem[]
}

export interface MenuGroup {
  label: string
  items: MenuItem[]
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LinkLike = ForwardRefExoticComponent<any>

export interface SideMenuProps {
  groups: MenuGroup[]
  link: LinkLike
  /** The number for a page, with what it counts; null for none. */
  countFor: (href: string) => NavCount | null
  /** The switch between CompeteR's apps, stacked when `vertical`. */
  appSwitch: (vertical: boolean) => ReactNode
  onNavigate?: () => void
  /** Desktop only: the narrow icon rail instead of the full panel. */
  rail?: boolean
  /** Desktop only: collapse to the rail, or expand from it. Absent on a phone. */
  onToggleRail?: () => void
}

const isActive = (pathname: string, { href, exact }: MenuItem) => pathname === href || (!exact && pathname.startsWith(`${href}/`))

const LINK_STYLE = { borderRadius: 8, fontFamily: 'var(--font-mono), monospace', fontSize: 13 }

/** Where a section's rows start their "decode", one after another (ms). */
const ROW_STAGGER_MS = 50

/** The number at the end of a row, with what it counts on hover. */
function CountMark({ count, fadeKey, fadeDelay }: { count: NavCount; fadeKey?: number; fadeDelay?: number }) {
  return (
    <Tooltip label={count.hint} withArrow position="right" multiline maw={260} openDelay={300}>
      <span
        key={fadeKey}
        className={`nav-count${count.attention ? ' nav-count-attention' : ''}${fadeKey ? ' nav-count-fade' : ''}`}
        style={fadeKey ? { animationDelay: `${fadeDelay ?? 0}ms` } : undefined}
        data-testid="nav-count"
      >
        {formatNavCount(count.value)}
      </span>
    </Tooltip>
  )
}

export function SideMenu({ groups, link: Link, countFor, appSwitch, onNavigate, rail = false, onToggleRail }: SideMenuProps) {
  const pathname = usePathname() ?? ''

  // Sections open when the route moves into them and close when it leaves; in
  // between, the user opens and closes them by hand.
  const activeSection = groups.flatMap((g) => g.items)
    .find((i) => i.children?.some((c) => isActive(pathname, c)))?.label ?? null
  const [opened, setOpened] = useState<Record<string, boolean>>(() => (activeSection ? { [activeSection]: true } : {}))
  const lastActive = useRef(activeSection)
  useEffect(() => {
    if (lastActive.current === activeSection) return
    const before = lastActive.current
    lastActive.current = activeSection
    setOpened((prev) => ({ ...prev, ...(before ? { [before]: false } : {}), ...(activeSection ? { [activeSection]: true } : {}) }))
  }, [activeSection])

  // A run id per section: opened by a click plays the "decode" once; opened by
  // a link (or closed) is 0, which shows the names as they are.
  const [play, setPlay] = useState<Record<string, number>>({})
  function toggleSection(label: string, open: boolean) {
    setOpened((prev) => ({ ...prev, [label]: open }))
    setPlay((prev) => ({ ...prev, [label]: open ? (prev[label] ?? 0) + 1 : 0 }))
  }

  if (rail) return <Rail {...{ groups, link: Link, countFor, appSwitch, onToggleRail, pathname }} />

  /** `child`: a page inside a section, with its section's run id and its row. */
  function renderLink(item: MenuItem, child?: { run: number; row: number }) {
    const run = child?.run ?? 0
    const delay = (child?.row ?? 0) * ROW_STAGGER_MS
    const { href, label, icon: PageIcon } = item
    const count = countFor(href)
    return (
      <NavLink
        key={href}
        component={Link}
        href={href}
        // Closes the mobile menu, including when the link is the page already open.
        onClick={onNavigate}
        label={<ScrambleText text={label} play={run} delay={delay} />}
        aria-label={label}
        leftSection={<PageIcon size={16} stroke={1.5} />}
        rightSection={count ? <CountMark count={count} fadeKey={run || undefined} fadeDelay={delay + SCRAMBLE_TIMING.lead} /> : undefined}
        active={isActive(pathname, item)}
        variant="light"
        style={LINK_STYLE}
        className={child ? 'nav-tree-item' : undefined}
      />
    )
  }

  function renderItem(item: MenuItem) {
    const { label, icon: SectionIcon, children } = item
    if (!children) return renderLink(item)
    const run = play[label] ?? 0
    return (
      <NavLink
        key={label}
        label={label}
        leftSection={<SectionIcon size={16} stroke={1.5} />}
        active={children.some((c) => isActive(pathname, c))}
        variant="light"
        opened={!!opened[label]}
        onChange={(open) => toggleSection(label, open)}
        childrenOffset={0}
        classNames={{ children: 'nav-tree' }}
        style={LINK_STYLE}
      >
        {children.map((c, row) => renderLink(c, { run, row }))}
      </NavLink>
    )
  }

  return (
    <Stack gap={0} p="sm" pb="xs">
      <Group justify="space-between" wrap="nowrap" px={4} mb="md" gap={4}>
        {appSwitch(false)}
        {onToggleRail && (
          <Tooltip label="Collapse the menu" withArrow position="right">
            <ActionIcon variant="subtle" color="gray" size="lg" onClick={onToggleRail} aria-label="Collapse the menu" data-testid="nav-collapse" ml="auto">
              <IconLayoutSidebarLeftCollapse size={20} stroke={1.5} />
            </ActionIcon>
          </Tooltip>
        )}
      </Group>
      {groups.map((group) => (
        <Stack key={group.label} gap={0} mb="sm">
          <Text className="mono-label" px="sm" mb={4}>{group.label}</Text>
          {group.items.map(renderItem)}
        </Stack>
      ))}
    </Stack>
  )
}

/**
 * The collapsed panel (desktop): one icon per item, its name and number on
 * hover. A section opens a small menu of its pages to the right.
 */
function Rail({ groups, link: Link, countFor, appSwitch, onToggleRail, pathname }: Omit<SideMenuProps, 'onNavigate' | 'rail'> & { pathname: string }) {
  function railLink(item: MenuItem) {
    const { href, label, icon: PageIcon } = item
    const count = countFor(href)
    const active = isActive(pathname, item)
    const icon = (
      <ActionIcon component={Link} href={href} aria-label={label} variant={active ? 'light' : 'subtle'} color={active ? 'brand' : 'gray'} size="lg">
        <PageIcon size={20} stroke={1.5} />
      </ActionIcon>
    )
    return (
      <Tooltip key={href} label={count ? `${label} · ${count.hint}` : label} withArrow position="right" multiline maw={260}>
        {count?.attention
          ? <Indicator label={formatNavCount(count.value)} size={16} offset={4} color="orange" inline>{icon}</Indicator>
          : icon}
      </Tooltip>
    )
  }

  function railSection({ label, icon: SectionIcon, children = [] }: MenuItem) {
    const active = children.some((c) => isActive(pathname, c))
    const waiting = children.map((c) => countFor(c.href)).find((c) => c?.attention)
    const icon = (
      <ActionIcon aria-label={label} variant={active ? 'light' : 'subtle'} color={active ? 'brand' : 'gray'} size="lg">
        <SectionIcon size={20} stroke={1.5} />
      </ActionIcon>
    )
    return (
      <Menu key={label} position="right-start" offset={10} withArrow trigger="click-hover" openDelay={80} closeDelay={150} shadow="md" width={230}>
        {waiting
          ? <Indicator label={formatNavCount(waiting.value)} size={16} offset={4} color="orange" inline><Menu.Target>{icon}</Menu.Target></Indicator>
          : <Menu.Target>{icon}</Menu.Target>}
        <Menu.Dropdown>
          <Menu.Label>{label}</Menu.Label>
          {children.map((child) => {
            const ChildIcon = child.icon
            const count = countFor(child.href)
            return (
              <Menu.Item
                key={child.href}
                component={Link}
                href={child.href}
                leftSection={<ChildIcon size={16} stroke={1.5} />}
                rightSection={count ? <span className="nav-count">{formatNavCount(count.value)}</span> : undefined}
                style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 13 }}
                bg={isActive(pathname, child) ? 'var(--mantine-color-brand-light)' : undefined}
              >
                {child.label}
              </Menu.Item>
            )
          })}
        </Menu.Dropdown>
      </Menu>
    )
  }

  return (
    <Stack gap="xs" align="center" py="md" data-testid="nav-rail">
      {onToggleRail && (
        <Tooltip label="Expand the menu" withArrow position="right">
          <ActionIcon variant="subtle" color="gray" size="lg" onClick={onToggleRail} aria-label="Expand the menu" data-testid="nav-expand">
            <IconLayoutSidebarLeftExpand size={20} stroke={1.5} />
          </ActionIcon>
        </Tooltip>
      )}
      {appSwitch(true)}
      {groups.map((group) => (
        <Stack key={group.label} gap={4} align="center" w="100%">
          <Divider w={28} my={4} />
          {group.items.map((item) => (item.children ? railSection(item) : railLink(item)))}
        </Stack>
      ))}
    </Stack>
  )
}
