'use client'

import { useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { Alert, Anchor, Badge, Button, Card, Code, Group, SegmentedControl, Stack, Table, Text } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { STATUS_COLOR, STATUS_LABEL, isApprovedAsIs } from '@/lib/actions'
import type { Action } from '@/types/database'

const fetcher = (url: string) => fetch(url).then(async (r) => { if (!r.ok) throw new Error((await r.json()).error ?? r.statusText); return r.json() })
const CHANNEL: Record<Action['channel'], string> = { x: 'X', reddit: 'Reddit', bluesky: 'Bluesky', own: 'Your channel' }
const SOURCE: Record<Action['source'], string> = { competer2_priority: 'CompeteR post', competer2_seed: 'CompeteR draft', thread: 'Thread answer', manual: 'Written here' }

/** Every item to place, one row per destination. */
export default function ActionsPage() {
  const [filter, setFilter] = useState<'ready' | 'open' | 'all'>('open')
  const { data: rows, error } = useSWR<Action[]>(`/api/actions${filter === 'all' ? '' : '?open=1'}`, fetcher)
  // "Ready to post": approved exactly as it stands, not filled in yet (the extension's badge counts these).
  const data = filter === 'ready' ? rows?.filter((a) => a.status === 'approved' && isApprovedAsIs(a)) : rows

  return (
    <Stack maw={1000}>
      <PageHeader
        title="Outbound"
        description="Each item is one text for one place. Draft it, approve it, then copy it or let C4br fill it in. You always click the site's own Post button."
        action={<Button component={Link} href="/actions/new" leftSection={<IconPlus size={16} />}>New</Button>}
      />
      <SegmentedControl w={360} value={filter} onChange={(v) => setFilter(v as 'ready' | 'open' | 'all')} data={[{ value: 'ready', label: 'Ready to post' }, { value: 'open', label: 'To do' }, { value: 'all', label: 'All' }]} />
      {error && <Alert color="red">{String(error.message ?? error)}</Alert>}
      <Card withBorder p={0}>
        <Table highlightOnHover>
          <Table.Tbody>
            {data?.map((a) => (
              <Table.Tr key={a.id}>
                <Table.Td w={130}><Badge variant="light" color={STATUS_COLOR[a.status]}>{STATUS_LABEL[a.status]}</Badge></Table.Td>
                <Table.Td>
                  <Anchor component={Link} href={`/actions/${a.id}`} size="sm" fw={500} lineClamp={1}>{a.title || a.text || '(empty draft)'}</Anchor>
                  <Group gap={6}><Text size="xs" c="dimmed">{CHANNEL[a.channel]}</Text><Code>{a.host}</Code>{a.community && <Text size="xs" c="dimmed">{a.community}</Text>}</Group>
                </Table.Td>
                <Table.Td><Text size="xs" c="dimmed">{SOURCE[a.source]} · {new Date(a.updated_at).toLocaleString()}</Text></Table.Td>
              </Table.Tr>
            ))}
            {data && data.length === 0 && (
              <Table.Tr><Table.Td><Text size="sm" c="dimmed" p="xs">{filter === 'ready' ? 'Nothing approved and waiting. Approve an item, on any device; C4br shows the count on its toolbar icon.' : `Nothing ${filter === 'open' ? 'to do' : 'yet'}. Promote a post from CompeteR, or click New.`}</Text></Table.Td></Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Card>
    </Stack>
  )
}
