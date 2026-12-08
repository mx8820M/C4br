'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Alert, Anchor, Badge, Button, Card, Checkbox, Code, Group, Modal, Select, Stack, Table, Text, TextInput, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { PageHeader } from '@/components/ui/PageHeader'
import { KINDS, KIND_LABEL } from '@/lib/outbound'
import type { Proposal } from '@/types/database'

type Row = Proposal & { email: string | null }
interface Data { pending: Row[]; decided: Row[] }
type Kind = (typeof KINDS)[number]
const LABEL = { add_site: 'Add this site', removed_post: 'Post removed' } as const
const fetcher = (url: string) => fetch(url).then(async (r) => { if (!r.ok) throw new Error((await r.json()).error ?? r.statusText); return r.json() })

/**
 * Users' proposals. Approving "add this site" can list it as a destination in one step. A
 * removed-post report changes nothing by itself: if reports pile up for a site, lower its
 * limits on Site policy.
 */
export default function ProposalsPage() {
  const { data, error, mutate } = useSWR<Data>('/api/admin/proposals', fetcher)
  const [deciding, setDeciding] = useState<{ p: Row; status: 'approved' | 'rejected'; note: string; list: boolean; name: string; kind: Kind } | null>(null)
  const [saving, setSaving] = useState(false)

  async function decide() {
    if (!deciding) return
    setSaving(true)
    const { p, status, note, list, name, kind } = deciding
    const res = await fetch(`/api/admin/proposals/${p.id}`, {
      method: 'PATCH', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status, admin_note: note.trim() || null, destination: list && status === 'approved' && p.kind === 'add_site' ? { name, kind } : null }),
    })
    setSaving(false)
    if (!res.ok) { notifications.show({ color: 'red', message: (await res.json()).error ?? 'Failed' }); return }
    setDeciding(null)
    void mutate()
  }

  const open = (p: Row, status: 'approved' | 'rejected') => setDeciding({ p, status, note: '', list: p.kind === 'add_site' && status === 'approved', name: p.host, kind: 'community' })

  const rows = (list: Row[], actions: boolean) => list.map((p) => (
    <Table.Tr key={p.id}>
      <Table.Td>
        <Group gap={6}><Badge size="xs" variant="light" color={p.kind === 'removed_post' ? 'orange' : 'blue'}>{LABEL[p.kind]}</Badge><Code>{p.host}</Code></Group>
        {p.url && <Anchor href={p.url} target="_blank" rel="noopener noreferrer nofollow" size="xs">{p.url}</Anchor>}
      </Table.Td>
      <Table.Td><Text size="sm">{p.note}</Text>{p.admin_note && <Text size="xs" c="dimmed">Admin: {p.admin_note}</Text>}</Table.Td>
      <Table.Td><Text size="xs" c="dimmed">{p.email ?? 'unknown'} · {new Date(p.created_at).toLocaleDateString()}</Text></Table.Td>
      <Table.Td>
        {actions ? (
          <Group gap={4} justify="flex-end" wrap="nowrap">
            <Button size="xs" variant="light" color="green" onClick={() => open(p, 'approved')}>Approve</Button>
            <Button size="xs" variant="subtle" color="gray" onClick={() => open(p, 'rejected')}>Reject</Button>
          </Group>
        ) : <Badge size="sm" variant="light" color={p.status === 'approved' ? 'green' : 'gray'}>{p.status}</Badge>}
      </Table.Td>
    </Table.Tr>
  ))

  return (
    <Stack maw={1000}>
      <PageHeader title="Proposals" description="Sites users suggest, and posts they report as removed. Approving or rejecting tells the user; only approving with “list it” changes what users see." />
      {error && <Alert color="red">{String(error.message ?? error)}</Alert>}
      <Text fw={600}>Waiting ({data?.pending.length ?? 0})</Text>
      <Card withBorder p={0}><Table><Table.Tbody>
        {data && rows(data.pending, true)}
        {data && data.pending.length === 0 && <Table.Tr><Table.Td><Text size="sm" c="dimmed" p="xs">Nothing waiting.</Text></Table.Td></Table.Tr>}
      </Table.Tbody></Table></Card>
      <Text fw={600} mt="md">Decided</Text>
      <Card withBorder p={0}><Table><Table.Tbody>{data && rows(data.decided, false)}</Table.Tbody></Table></Card>

      <Modal opened={!!deciding} onClose={() => setDeciding(null)} title={deciding?.status === 'approved' ? 'Approve' : 'Reject'}>
        {deciding && (
          <Stack>
            <Text size="sm">{LABEL[deciding.p.kind]}: <Code>{deciding.p.host}</Code></Text>
            {deciding.status === 'approved' && deciding.p.kind === 'add_site' && (
              <Card withBorder p="sm">
                <Stack gap="xs">
                  <Checkbox label="List it as a curated destination" checked={deciding.list} onChange={(e) => setDeciding({ ...deciding, list: e.currentTarget.checked })} />
                  {deciding.list && (
                    <Group grow>
                      <TextInput label="Name" maxLength={200} value={deciding.name} onChange={(e) => setDeciding({ ...deciding, name: e.currentTarget.value })} />
                      <Select label="Kind" data={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))} value={deciding.kind} allowDeselect={false} onChange={(v) => setDeciding({ ...deciding, kind: (v ?? 'community') as Kind })} />
                    </Group>
                  )}
                </Stack>
              </Card>
            )}
            {deciding.p.kind === 'removed_post' && deciding.status === 'approved' && (
              <Text size="xs" c="dimmed">Approving a report only acknowledges it. To act on it, lower the site&apos;s limits on Site policy.</Text>
            )}
            <Textarea label="Note to the user (optional)" maxLength={1000} value={deciding.note} onChange={(e) => setDeciding({ ...deciding, note: e.currentTarget.value })} />
            <Group justify="flex-end"><Button loading={saving} color={deciding.status === 'approved' ? 'green' : 'gray'} onClick={() => void decide()}>{deciding.status === 'approved' ? 'Approve' : 'Reject'}</Button></Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  )
}
