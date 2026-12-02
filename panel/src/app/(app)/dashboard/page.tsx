'use client'

import { Anchor, Card, List, SimpleGrid, Stack, Text } from '@mantine/core'
import Link from 'next/link'
import { PageHeader } from '@/components/ui/PageHeader'
import { useExtension } from '@/lib/c4br/useExtension'

export default function DashboardPage() {
  const { state } = useExtension()
  const status =
    state.status === 'checking' ? 'Checking…'
    : state.status === 'missing' ? 'Not found in this browser'
    : state.status === 'off' ? 'Installed, turned off'
    : state.hello.session ? 'Connected' : 'Installed, not connected'

  return (
    <Stack maw={900}>
      <PageHeader title="Outbound" description="Promote what you publish on the sites you choose: drafts from CompeteR, filled in by the C4br browser extension, posted by you." />
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <Card withBorder>
          <Text fw={600} mb={4}>Extension</Text>
          <Text size="sm" mb="xs">{status}</Text>
          <Anchor component={Link} href="/extension" size="sm">Open the extension page</Anchor>
        </Card>
        <Card withBorder>
          <Text fw={600} mb={4}>Channels</Text>
          <Text size="sm" mb="xs">Language, length and tone for X, Reddit and Bluesky. Promote a post from CompeteR with its <b>Promote</b> button.</Text>
          <Anchor component={Link} href="/channels" size="sm">Open the channel settings</Anchor>
          <Text fw={600} mt="md" mb={4}>Coming next</Text>
          <List size="sm" spacing={2}>
            <List.Item>Your own subreddits, forums and directories, each with its rules</List.Item>
            <List.Item>A version per destination, approve, then open and prefill</List.Item>
          </List>
        </Card>
      </SimpleGrid>
      <Text size="xs" c="dimmed">Everything here also works without the extension: copy the text and post it yourself.</Text>
    </Stack>
  )
}
