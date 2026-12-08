'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Alert, Badge, Button, Card, Checkbox, Code, Group, Modal, Select, Stack, Table, Text, TextInput, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconPlus } from '@tabler/icons-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { KINDS, KIND_LABEL, hostOf } from '@/lib/outbound'
import type { Destination } from '@/types/database'

type Kind = (typeof KINDS)[number]
type Form = { name: string; kind: Kind; host: string; url: string; notes: string; rules_summary: string; tested_by: string; tested_at: string; active: boolean }
const EMPTY: Form = { name: '', kind: 'community', host: '', url: '', notes: '', rules_summary: '', tested_by: '', tested_at: '', active: true }
const fetcher = (url: string) => fetch(url).then(async (r) => { if (!r.ok) throw new Error((await r.json()).error ?? r.statusText); return r.json() })
const fromRow = (d: Destination): Form => ({
  name: d.name, kind: d.kind, host: d.host, url: d.url ?? '', notes: d.notes ?? '', rules_summary: d.rules_summary ?? '',
  tested_by: d.tested_by ?? '', tested_at: d.tested_at ?? '', active: d.active,
})
const toBody = (f: Form) => ({
  name: f.name, kind: f.kind, host: f.host.trim().toLowerCase(), url: f.url.trim() || null, notes: f.notes.trim() || null,
  rules_summary: f.rules_summary.trim() || null, tested_by: f.tested_by.trim() || null, tested_at: f.tested_at.trim() || null, active: f.active,
})

/**
 * The curated places to post. Active ones are shown to users under "Pick from curated" and
 * published in the live list's `recommended`; a recommendation grants nothing by itself.
 */
export default function DestinationsPage() {
  const { data, error, mutate } = useSWR<Destination[]>('/api/admin/destinations', fetcher)
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!editing) return
    setSaving(true)
    const res = await fetch(editing.id ? `/api/admin/destinations/${editing.id}` : '/api/admin/destinations', {
      method: editing.id ? 'PATCH' : 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(toBody(editing.form)),
    })
    setSaving(false)
    const json = await res.json()
    if (!res.ok) { notifications.show({ color: 'red', message: json.error ?? 'Failed' }); return }
    setEditing(null)
    void mutate()
  }

  async function remove(d: Destination) {
    if (!window.confirm(`Remove "${d.name}"? Users who added it keep their own channel.`)) return
    const res = await fetch(`/api/admin/destinations/${d.id}`, { method: 'DELETE' })
    if (!res.ok) { notifications.show({ color: 'red', message: (await res.json()).error ?? 'Failed' }); return }
    void mutate()
  }

  const f = editing?.form
  const set = (patch: Partial<Form>) => setEditing((e) => (e ? { ...e, form: { ...e.form, ...patch } } : e))

  return (
    <Stack maw={1000}>
      <PageHeader
        title="Destinations"
        description="Curated places to post. Active ones appear under “Pick from curated” on Channels and in the live list as recommendations. Each change is recorded in the site-policy history."
        action={<Button leftSection={<IconPlus size={16} />} onClick={() => setEditing({ id: null, form: EMPTY })}>Add a destination</Button>}
      />
      {error && <Alert color="red">{String(error.message ?? error)}</Alert>}
      <Card withBorder p={0}>
        <Table striped highlightOnHover>
          <Table.Thead><Table.Tr><Table.Th>Name</Table.Th><Table.Th>Hostname</Table.Th><Table.Th>Tested</Table.Th><Table.Th /></Table.Tr></Table.Thead>
          <Table.Tbody>
            {data?.map((d) => (
              <Table.Tr key={d.id}>
                <Table.Td>
                  <Group gap={6}><Text size="sm" fw={500}>{d.name}</Text><Badge size="xs" variant="light" color="gray">{KIND_LABEL[d.kind]}</Badge>{!d.active && <Badge size="xs" color="gray">inactive</Badge>}</Group>
                  {d.rules_summary && <Text size="xs" c="dimmed" lineClamp={1}>{d.rules_summary}</Text>}
                </Table.Td>
                <Table.Td><Code>{d.host}</Code></Table.Td>
                <Table.Td><Text size="xs" c="dimmed">{[d.tested_by, d.tested_at].filter(Boolean).join(' · ')}</Text></Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <Button size="xs" variant="subtle" onClick={() => setEditing({ id: d.id, form: fromRow(d) })}>Edit</Button>
                    <Button size="xs" variant="subtle" color="red" onClick={() => void remove(d)}>Remove</Button>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
            {data && data.length === 0 && <Table.Tr><Table.Td colSpan={4}><Text size="sm" c="dimmed">No destinations yet.</Text></Table.Td></Table.Tr>}
          </Table.Tbody>
        </Table>
      </Card>

      <Modal opened={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit destination' : 'Add a destination'} size="lg">
        {f && (
          <Stack>
            <Group grow>
              <TextInput label="Name" placeholder="r/SaaS" maxLength={200} value={f.name} onChange={(e) => set({ name: e.currentTarget.value })} />
              <Select label="Kind" data={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))} value={f.kind} allowDeselect={false} onChange={(v) => set({ kind: (v ?? 'community') as Kind })} />
            </Group>
            <Group grow>
              <TextInput label="Address" placeholder="https://www.reddit.com/r/SaaS" value={f.url} onChange={(e) => { const url = e.currentTarget.value; const h = hostOf(url.trim()); set(h && !f.host ? { url, host: h } : { url }) }} />
              <TextInput label="Hostname" placeholder="www.reddit.com" value={f.host} onChange={(e) => set({ host: e.currentTarget.value })} />
            </Group>
            <Textarea label="Rules in short" description="Shown to users and sent to the extension as the recommendation's note" autosize minRows={2} maxLength={2000} value={f.rules_summary} onChange={(e) => set({ rules_summary: e.currentTarget.value })} />
            <Textarea label="Internal notes" autosize minRows={2} maxLength={2000} value={f.notes} onChange={(e) => set({ notes: e.currentTarget.value })} />
            <Group grow>
              <TextInput label="Tested by" maxLength={200} value={f.tested_by} onChange={(e) => set({ tested_by: e.currentTarget.value })} />
              <TextInput label="Tested on" placeholder="YYYY-MM-DD" value={f.tested_at} onChange={(e) => set({ tested_at: e.currentTarget.value })} />
            </Group>
            <Checkbox label="Active: shown to users and recommended" checked={f.active} onChange={(e) => set({ active: e.currentTarget.checked })} />
            <Group justify="flex-end"><Button loading={saving} onClick={() => void save()}>Save</Button></Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  )
}
