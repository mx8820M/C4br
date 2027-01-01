'use client'

import { Alert, Anchor, Badge, Button, Card, Code, Group, List, Stack, Text, Title } from '@mantine/core'
import { IconPlugConnected, IconPuzzle, IconRefresh } from '@tabler/icons-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useExtension } from '@/lib/c4br/useExtension'
import { SavedSites } from '@/components/extension/SavedSites'

const REPO = 'https://github.com/mx8820M/C4br'
const CAP_LABEL: Record<string, string> = {
  'page.read': 'read pages you send it to',
  'page.fill': 'fill boxes (you click Post)',
  'page.navigate': 'open pages on sites you allowed',
}

/** The extension in this browser: installed? connected? what may it do? Needs no account. */
export default function ExtensionPage() {
  const { state, refresh, connect, connecting, message, client } = useExtension()

  return (
    <Stack gap="lg" maw={760}>
      <PageHeader
        title="Browser extension"
        description="C4br fills in drafts you approved, only on the sites you allow, and logs everything it does. It is open source."
        action={<Button variant="default" leftSection={<IconRefresh size={16} />} onClick={() => void refresh()}>Check again</Button>}
      />

      {state.status === 'checking' && <Text c="dimmed">Looking for the extension…</Text>}

      {state.status === 'missing' && (
        <Card withBorder p="lg">
          <Stack gap="sm">
            <SectionHeader icon={<IconPuzzle size={16} />} title="No answer from the extension on this page" />
            <Text size="sm">Either it isn&apos;t installed in this browser, or this site isn&apos;t connected yet:</Text>
            <List size="sm" spacing={4}>
              <List.Item>Install it: <Anchor href={`${REPO}/releases/latest/download/c4br-firefox.xpi`}>Firefox</Anchor> · <Anchor href={`${REPO}/releases/latest/download/c4br-chrome.zip`}>Chrome, Edge, Brave</Anchor> (unzip, then Load unpacked). Step by step: <Anchor href={`${REPO}/blob/main/docs/INSTALL.md`} target="_blank">install guide</Anchor>.</List.Item>
              <List.Item>Then open the C4br popup (the puzzle piece in the toolbar), find this site under <b>Apps</b> and click <b>Connect</b>. Reload this page.</List.Item>
            </List>
          </Stack>
        </Card>
      )}

      {state.status === 'off' && (
        <Alert color="orange" title="C4br is turned off">
          Its kill switch is on. Turn it back on in the C4br popup; until then it does nothing anywhere.
        </Alert>
      )}

      {(state.status === 'ready' || state.status === 'off') && (
        <Card withBorder p="lg">
          <Stack gap="sm">
            <SectionHeader
              icon={<IconPuzzle size={16} />} title={`C4br ${state.hello.version}`}
              badge={<Badge color={state.status === 'ready' ? 'teal' : 'orange'} variant="light">{state.status === 'ready' ? 'on' : 'off'}</Badge>}
            />

            {state.hello.session ? (
              <>
                <Text size="sm">Connected until {new Date(state.hello.session.expiresAt).toLocaleString()}. This panel may:</Text>
                <List size="sm" spacing={4}>
                  {state.hello.session.capabilities.map((c) => <List.Item key={c}>{CAP_LABEL[c] ?? c}</List.Item>)}
                </List>
              </>
            ) : (
              <Group justify="space-between" align="center">
                <Text size="sm">This panel isn&apos;t connected to the extension in this tab yet.</Text>
                <Button leftSection={<IconPlugConnected size={16} />} loading={connecting} onClick={() => void connect()}>Connect</Button>
              </Group>
            )}
            {message && <Text size="sm" c="dimmed">{message}</Text>}

            <Title order={5} mt="xs">Sites you allowed</Title>
            {state.hello.allowedHosts.length ? (
              <Group gap="xs">{state.hello.allowedHosts.map((h) => <Code key={h}>{h}</Code>)}</Group>
            ) : (
              <Text size="sm" c="dimmed">None yet. You add sites one at a time, in the extension.</Text>
            )}
          </Stack>
        </Card>
      )}

      {state.status === 'ready' && (
        <SavedSites client={client.current} allowedHosts={state.hello.allowedHosts} sessionLive={!!state.hello.session} />
      )}

      <Text size="xs" c="dimmed">
        Source code, privacy policy and threat model: <Anchor href={REPO} target="_blank" size="xs">{REPO.replace('https://', '')}</Anchor>
      </Text>
    </Stack>
  )
}
