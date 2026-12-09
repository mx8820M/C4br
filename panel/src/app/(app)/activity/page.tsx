'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Alert, Anchor, Badge, Card, Code, Group, Stack, Table, Text } from '@mantine/core'
import { PageHeader } from '@/components/ui/PageHeader'
import { useExtension } from '@/lib/c4br/useExtension'

interface Entry { id: string; at: number; kind: string; host: string | null; outcome: 'allowed' | 'denied' | 'done' | 'failed'; code?: string; detail?: string }
const COLOR = { allowed: 'blue', done: 'green', denied: 'orange', failed: 'red' } as const
const POLL_MS = 3000

/**
 * What the extension in this browser did for this panel, live: its own audit log, read through
 * the gateway (`activity.get`), this panel's entries only. Nothing here is stored on a server.
 */
export default function ActivityPage() {
  const ext = useExtension()
  const sessionLive = ext.state.status === 'ready' && !!ext.state.hello.session
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    if (!sessionLive) return
    let stop = false
    const tick = async () => {
      const c = ext.client.current
      if (!c || stop) return
      const r = await c.send<{ entries: Entry[] }>('activity.get')
      if (stop) return
      if (r.ok && r.result) { setEntries(r.result.entries); setProblem(null) } else setProblem(r.code ?? 'unknown')
    }
    void tick()
    const t = setInterval(() => { if (document.visibilityState === 'visible') void tick() }, POLL_MS)
    return () => { stop = true; clearInterval(t) }
  }, [sessionLive, ext.client])

  return (
    <Stack maw={1000}>
      <PageHeader title="Activity" description="What C4br did for this panel, from the extension's own log in this browser. Updates every few seconds." />
      {!sessionLive && ext.state.status !== 'checking' && (
        <Alert color="gray">Connect the extension in this tab to see its activity: <Anchor component={Link} href="/extension" size="sm">Extension</Anchor>.</Alert>
      )}
      {ext.state.status === 'off' && <Alert color="orange">C4br is turned off: it does nothing until you turn it on in its popup.</Alert>}
      {problem && <Alert color="orange">The extension did not answer ({problem}).</Alert>}
      {entries && (
        <Card withBorder p={0}>
          <Table>
            <Table.Tbody>
              {entries.map((e) => (
                <Table.Tr key={e.id}>
                  <Table.Td w={170}><Text size="xs" c="dimmed">{new Date(e.at).toLocaleString()}</Text></Table.Td>
                  <Table.Td><Group gap={6}><Code>{e.kind}</Code>{e.host && <Text size="sm">{e.host}</Text>}</Group></Table.Td>
                  <Table.Td><Group gap={6}><Badge size="sm" variant="light" color={COLOR[e.outcome]}>{e.outcome}</Badge>{e.code && <Text size="xs" c="dimmed">{e.code}</Text>}</Group></Table.Td>
                  <Table.Td><Text size="xs" c="dimmed" lineClamp={1}>{e.detail}</Text></Table.Td>
                  <Table.Td><Text size="xs" c="dimmed">{e.id}</Text></Table.Td>
                </Table.Tr>
              ))}
              {entries.length === 0 && <Table.Tr><Table.Td><Text size="sm" c="dimmed" p="xs">Nothing yet.</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
        </Card>
      )}
      <Text size="xs" c="dimmed">The full log, for every app, is in the C4br popup. Approved sending (G2) and its cancel window arrive here in the next release.</Text>
    </Stack>
  )
}
