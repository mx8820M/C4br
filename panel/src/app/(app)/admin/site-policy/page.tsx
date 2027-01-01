'use client'

import { useState } from 'react'
import useSWR from 'swr'
import {
  Alert, Anchor, Badge, Button, Card, Checkbox, Code, Group, Modal, NumberInput, Select, Stack, Table, Text, TextInput, Textarea, Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconPlus } from '@tabler/icons-react'
import { InfoTip } from '@/components/ui/InfoTip'
import { PageHeader } from '@/components/ui/PageHeader'
import type { PolicyEntry, PolicyHistory } from '@/types/database'

interface Data { entries: PolicyEntry[]; version: number; history: PolicyHistory[] }
type Form = { host: string; blocked: boolean; max_grade: string; daily_cap: number | ''; min_spacing_seconds: number | ''; note: string; reason: string }

const EMPTY: Form = { host: '', blocked: false, max_grade: '', daily_cap: '', min_spacing_seconds: '', note: '', reason: '' }
const fetcher = (url: string) => fetch(url).then(async (r) => { if (!r.ok) throw new Error((await r.json()).error ?? r.statusText); return r.json() })

const toBody = (f: Form) => ({
  host: f.host,
  blocked: f.blocked,
  max_grade: f.max_grade === '' ? null : Number(f.max_grade),
  daily_cap: f.daily_cap === '' ? null : f.daily_cap,
  min_spacing_seconds: f.min_spacing_seconds === '' ? null : f.min_spacing_seconds,
  note: f.note.trim() || null,
  reason: f.reason,
})
const fromEntry = (e: PolicyEntry): Form => ({
  host: e.host, blocked: e.blocked, max_grade: e.max_grade === null ? '' : String(e.max_grade),
  daily_cap: e.daily_cap ?? '', min_spacing_seconds: e.min_spacing_seconds ?? '', note: e.note ?? '', reason: '',
})

/**
 * The live site policy. Entries can only TIGHTEN what each extension release allows: block a
 * hostname, lower its grade, cap or spacing. The extension ignores anything looser. Every
 * change records who, when and why.
 */
export default function SitePolicyPage() {
  const { data, error, mutate } = useSWR<Data>('/api/admin/site-policy', fetcher)
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null)
  const [removing, setRemoving] = useState<{ entry: PolicyEntry; reason: string } | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!editing) return
    setSaving(true)
    const res = await fetch(editing.id ? `/api/admin/site-policy/${editing.id}` : '/api/admin/site-policy', {
      method: editing.id ? 'PATCH' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(toBody(editing.form)),
    })
    setSaving(false)
    const json = await res.json()
    if (!res.ok) { notifications.show({ color: 'red', message: json.error ?? 'Failed' }); return }
    setEditing(null)
    void mutate()
  }

  async function remove() {
    if (!removing) return
    setSaving(true)
    const res = await fetch(`/api/admin/site-policy/${removing.entry.id}`, {
      method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reason: removing.reason }),
    })
    setSaving(false)
    if (!res.ok) { notifications.show({ color: 'red', message: (await res.json()).error ?? 'Failed' }); return }
    setRemoving(null)
    void mutate()
  }

  const f = editing?.form
  const set = (patch: Partial<Form>) => setEditing((e) => (e ? { ...e, form: { ...e.form, ...patch } } : e))

  return (
    <Stack gap="lg" maw={1000}>
      <PageHeader
        title="Site policy"
        description={<>The live list the extension fetches every 48 hours. It can only block or tighten; raising a limit needs a new extension release.<InfoTip>The extension reads it from /api/public/site-policy.</InfoTip></>}
        action={<Button leftSection={<IconPlus size={16} />} onClick={() => setEditing({ id: null, form: EMPTY })}>Add a site</Button>}
      />
      {error && <Alert color="red">{String(error.message ?? error)}</Alert>}
      {data && (
        <Text size="sm" c="dimmed">
          Version {data.version} · {data.entries.length} {data.entries.length === 1 ? 'entry' : 'entries'} ·{' '}
          <Anchor href="/api/public/site-policy" target="_blank" size="sm">view what the extension sees</Anchor>
        </Text>
      )}

      <Card withBorder p={0}>
        <Table.ScrollContainer minWidth={640}>
        <Table highlightOnHover verticalSpacing="sm" horizontalSpacing="md">
          <Table.Thead>
            <Table.Tr><Table.Th>Hostname</Table.Th><Table.Th>Rule</Table.Th><Table.Th>Note</Table.Th><Table.Th /></Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data?.entries.map((e) => (
              <Table.Tr key={e.id}>
                <Table.Td><Code>{e.host}</Code></Table.Td>
                <Table.Td>
                  <Group gap={4}>
                    {e.blocked && <Badge color="red" variant="light">blocked</Badge>}
                    {e.max_grade !== null && <Badge variant="light" color="gray">G{e.max_grade} max</Badge>}
                    {e.daily_cap !== null && <Badge variant="light" color="gray">{e.daily_cap}/day</Badge>}
                    {e.min_spacing_seconds !== null && <Badge variant="light" color="gray">{e.min_spacing_seconds}s apart</Badge>}
                  </Group>
                </Table.Td>
                <Table.Td><Text size="sm">{e.note}</Text></Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <Button size="xs" variant="subtle" onClick={() => setEditing({ id: e.id, form: fromEntry(e) })}>Edit</Button>
                    <Button size="xs" variant="subtle" color="red" onClick={() => setRemoving({ entry: e, reason: '' })}>Remove</Button>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
            {data && data.entries.length === 0 && (
              <Table.Tr><Table.Td colSpan={4}><Text size="sm" c="dimmed">No live entries: the extension uses the limits bundled in its release.</Text></Table.Td></Table.Tr>
            )}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
      </Card>

      <Title order={4}>Recent changes</Title>
      <Card withBorder p={0}>
        <Table.ScrollContainer minWidth={640}>
        <Table verticalSpacing="sm" horizontalSpacing="md">
          <Table.Tbody>
            {data?.history.map((h) => (
              <Table.Tr key={h.id}>
                <Table.Td><Text size="xs" c="dimmed">#{h.id} · {new Date(h.changed_at).toLocaleString()}</Text></Table.Td>
                <Table.Td><Text size="sm">{h.action} <Code>{h.host}</Code></Text></Table.Td>
                <Table.Td><Text size="sm">{h.reason}</Text></Table.Td>
                <Table.Td><Text size="xs" c="dimmed">{h.changed_by}</Text></Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
      </Card>

      <Modal opened={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit entry' : 'Add a site'}>
        {f && (
          <Stack>
            <TextInput label="Hostname" description="Exact (www.example.com) or all subdomains (*.example.org)" value={f.host} disabled={!!editing?.id} onChange={(e) => set({ host: e.currentTarget.value })} />
            <Checkbox label="Block this site everywhere" checked={f.blocked} onChange={(e) => set({ blocked: e.currentTarget.checked })} />
            <Select label="Maximum grade" description="Only lowers the release's grade" clearable data={[{ value: '0', label: 'G0 read only' }, { value: '1', label: 'G1 prefill' }]} value={f.max_grade || null} onChange={(v) => set({ max_grade: v ?? '' })} />
            <Group grow>
              <NumberInput label="Daily cap" min={0} max={10000} value={f.daily_cap} onChange={(v) => set({ daily_cap: v === '' ? '' : Number(v) })} />
              <NumberInput label="Seconds apart" min={0} max={86400} value={f.min_spacing_seconds} onChange={(v) => set({ min_spacing_seconds: v === '' ? '' : Number(v) })} />
            </Group>
            <TextInput label="Note shown to users" maxLength={1000} value={f.note} onChange={(e) => set({ note: e.currentTarget.value })} />
            <Textarea label="Why" description="Kept in the change history" required maxLength={500} value={f.reason} onChange={(e) => set({ reason: e.currentTarget.value })} />
            <Group justify="flex-end"><Button loading={saving} onClick={() => void save()}>Save</Button></Group>
          </Stack>
        )}
      </Modal>

      <Modal opened={!!removing} onClose={() => setRemoving(null)} title="Remove entry">
        {removing && (
          <Stack>
            <Text size="sm">Remove the live entry for <Code>{removing.entry.host}</Code>? The release&apos;s own limits apply again.</Text>
            <Textarea label="Why" required maxLength={500} value={removing.reason} onChange={(e) => setRemoving({ ...removing, reason: e.currentTarget.value })} />
            <Group justify="flex-end"><Button color="red" loading={saving} onClick={() => void remove()}>Remove</Button></Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  )
}
