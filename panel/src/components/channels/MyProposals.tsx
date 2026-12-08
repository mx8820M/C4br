'use client'

import useSWR from 'swr'
import { Badge, Card, Code, Group, Stack, Text } from '@mantine/core'
import type { Proposal } from '@/types/database'

const COLOR = { pending: 'yellow', approved: 'green', rejected: 'gray' } as const
const LABEL = { add_site: 'Add this site', removed_post: 'Post removed' } as const

/** The user's own proposals and how they were decided. Hidden while there are none. */
export function MyProposals() {
  const { data } = useSWR<Proposal[]>('/api/proposals', (u: string) => fetch(u).then((r) => (r.ok ? r.json() : [])))
  if (!data?.length) return null
  return (
    <Stack gap="xs">
      <Text fw={600}>Your proposals</Text>
      <Card withBorder p="xs">
        <Stack gap={6}>
          {data.map((p) => (
            <Group key={p.id} justify="space-between" wrap="nowrap">
              <Group gap={6} wrap="nowrap"><Text size="sm">{LABEL[p.kind]}</Text><Code>{p.host}</Code></Group>
              <Group gap={6} wrap="nowrap">
                {p.admin_note && <Text size="xs" c="dimmed" lineClamp={1}>{p.admin_note}</Text>}
                <Badge size="sm" variant="light" color={COLOR[p.status]}>{p.status}</Badge>
              </Group>
            </Group>
          ))}
        </Stack>
      </Card>
    </Stack>
  )
}
