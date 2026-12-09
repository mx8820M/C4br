'use client'

import { useState } from 'react'
import useSWR from 'swr'
import {
  Alert, Anchor, Badge, Button, Card, Code, Collapse, Group, Modal, NumberInput, Select, Stack, Table, Text, TextInput, Textarea, UnstyledButton,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconChevronDown, IconChevronRight, IconPlus, IconStar } from '@tabler/icons-react'
import { KINDS, KIND_LABEL, hostOf, toUserRules } from '@/lib/outbound'
import { LANGUAGES } from '@/lib/channels'
import type { C4brClient } from '@/lib/c4br/client'
import type { Destination, OutboundChannel } from '@/types/database'
import { ProposeModal, type ProposeDraft } from './ProposeModal'

type Kind = (typeof KINDS)[number]
type Form = {
  name: string; kind: Kind; host: string; url: string; destination_id: string | null; language: string | null
  tone: string; notes: string; daily_cap: number | ''; min_spacing_minutes: number | ''
}
const EMPTY: Form = { name: '', kind: 'community', host: '', url: '', destination_id: null, language: null, tone: '', notes: '', daily_cap: '', min_spacing_minutes: '' }
const fetcher = (url: string) => fetch(url).then(async (r) => { if (!r.ok) throw new Error((await r.json()).error ?? r.statusText); return r.json() })

const fromRow = (c: OutboundChannel): Form => ({
  name: c.name, kind: c.kind, host: c.host, url: c.url ?? '', destination_id: c.destination_id, language: c.language, tone: c.tone ?? '', notes: c.notes ?? '',
  daily_cap: c.daily_cap ?? '', min_spacing_minutes: c.min_spacing_seconds === null ? '' : Math.round(c.min_spacing_seconds / 60),
})
const toBody = (f: Form) => ({
  name: f.name, kind: f.kind, host: f.host.trim().toLowerCase(), url: f.url.trim() || null, destination_id: f.destination_id, language: f.language,
  tone: f.tone.trim() || null, notes: f.notes.trim() || null,
  daily_cap: f.daily_cap === '' ? null : f.daily_cap,
  min_spacing_seconds: f.min_spacing_minutes === '' ? null : Math.min(86_400, f.min_spacing_minutes * 60),
})
const hasLimits = (f: Form) => f.daily_cap !== '' || f.min_spacing_minutes !== ''

/**
 * The user's own places to post (subreddits, forums, directories), each with a tone and notes.
 * Limits are optional and hidden by default; when set they are handed to the extension, which
 * only ever lets them make a site stricter than the site policy.
 */
export function OwnChannels({ client, sessionLive }: { client: C4brClient | null; sessionLive: boolean }) {
  const { data: channels, error, mutate } = useSWR<OutboundChannel[]>('/api/outbound', fetcher)
  const { data: destinations } = useSWR<Destination[]>('/api/destinations', fetcher)
  const [editing, setEditing] = useState<{ id: string | null; form: Form; limits: boolean } | null>(null)
  const [picking, setPicking] = useState(false)
  const [proposing, setProposing] = useState<ProposeDraft | null>(null)
  const [saving, setSaving] = useState(false)

  /** Hand the caps to the extension, if it is connected in this tab. Never required. */
  async function pushCaps(list: OutboundChannel[]) {
    if (!client || !sessionLive) return
    const r = await client.setRules(toUserRules(list))
    if (!r.ok) notifications.show({ color: 'orange', message: `Saved, but the extension did not take the limits (${r.code}). Open the Extension page to reconnect.` })
  }

  async function save() {
    if (!editing) return
    setSaving(true)
    const res = await fetch(editing.id ? `/api/outbound/${editing.id}` : '/api/outbound', {
      method: editing.id ? 'PATCH' : 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(toBody(editing.form)),
    })
    setSaving(false)
    const json = await res.json()
    if (!res.ok) { notifications.show({ color: 'red', message: json.error ?? 'Save failed' }); return }
    setEditing(null)
    const next = await mutate()
    if (next) await pushCaps(next)
  }

  async function remove(c: OutboundChannel) {
    if (!window.confirm(`Remove "${c.name}"?`)) return
    const res = await fetch(`/api/outbound/${c.id}`, { method: 'DELETE' })
    if (!res.ok) { notifications.show({ color: 'red', message: (await res.json()).error ?? 'Failed' }); return }
    const next = await mutate()
    if (next) await pushCaps(next)
  }

  const f = editing?.form
  const set = (patch: Partial<Form>) => setEditing((e) => (e ? { ...e, form: { ...e.form, ...patch } } : e))
  const fromDestination = (d: Destination) => {
    setPicking(false)
    setEditing({ id: null, limits: false, form: { ...EMPTY, name: d.name, kind: d.kind, host: d.host, url: d.url ?? '', destination_id: d.id, notes: d.rules_summary ?? '' } })
  }
  const mine = new Set((channels ?? []).map((c) => c.destination_id).filter(Boolean))

  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <div>
          <Text fw={600}>Your channels</Text>
          <Text size="sm" c="dimmed">Subreddits, forums and directories you post to, with the tone and notes for each.</Text>
        </div>
        <Group gap="xs">
          <Button variant="default" leftSection={<IconStar size={16} />} onClick={() => setPicking(true)}>Pick from curated</Button>
          <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing({ id: null, form: EMPTY, limits: false })}>Add a channel</Button>
        </Group>
      </Group>
      {error && <Alert color="red">{String(error.message ?? error)}</Alert>}

      <Card withBorder p={0}>
        <Table highlightOnHover>
          <Table.Tbody>
            {channels?.map((c) => (
              <Table.Tr key={c.id}>
                <Table.Td>
                  <Text size="sm" fw={500}>{c.name}</Text>
                  <Group gap={4}><Code>{c.host}</Code><Badge size="xs" variant="light" color="gray">{KIND_LABEL[c.kind]}</Badge>{c.destination_id && <Badge size="xs" variant="light">curated</Badge>}</Group>
                </Table.Td>
                <Table.Td><Text size="xs" c="dimmed" lineClamp={2}>{[c.language, c.tone].filter(Boolean).join(' · ')}</Text></Table.Td>
                <Table.Td>
                  <Group gap={4}>
                    {c.daily_cap !== null && <Badge size="xs" variant="outline">{c.daily_cap}/day</Badge>}
                    {c.min_spacing_seconds !== null && <Badge size="xs" variant="outline">{Math.round(c.min_spacing_seconds / 60)} min apart</Badge>}
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end" wrap="nowrap">
                    <Button size="xs" variant="subtle" onClick={() => { const form = fromRow(c); setEditing({ id: c.id, form, limits: hasLimits(form) }) }}>Edit</Button>
                    <Button size="xs" variant="subtle" color="gray" onClick={() => setProposing({ kind: 'removed_post', host: c.host, url: '', note: '' })}>Post removed?</Button>
                    <Button size="xs" variant="subtle" color="red" onClick={() => void remove(c)}>Remove</Button>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
            {channels && channels.length === 0 && (
              <Table.Tr><Table.Td><Text size="sm" c="dimmed" p="xs">No channels yet. Add one, or pick from the curated list.</Text></Table.Td></Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Card>
      <Text size="xs" c="dimmed">
        Know a good place that isn&apos;t curated yet?{' '}
        <Anchor size="xs" component="button" onClick={() => setProposing({ kind: 'add_site', host: '', url: '', note: '' })}>Propose a site</Anchor>
        . An admin checks it before it is listed.
      </Text>

      <Modal opened={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit channel' : 'Add a channel'} size="lg">
        {f && editing && (
          <Stack>
            <TextInput label="Name" placeholder="e.g. r/SaaS" maxLength={120} value={f.name} onChange={(e) => set({ name: e.currentTarget.value })} />
            <Group grow align="flex-start">
              <TextInput
                label="Address"
                placeholder="https://www.reddit.com/r/SaaS"
                value={f.url}
                onChange={(e) => {
                  const url = e.currentTarget.value
                  const h = hostOf(url.trim())
                  set(h && (!f.host || f.host === hostOf(f.url.trim())) ? { url, host: h } : { url })
                }}
              />
              <TextInput label="Hostname" description="Exactly what C4br may work on" placeholder="www.reddit.com" value={f.host} onChange={(e) => set({ host: e.currentTarget.value })} />
            </Group>
            <Group grow>
              <Select label="Kind" data={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))} value={f.kind} allowDeselect={false} onChange={(v) => set({ kind: (v ?? 'community') as Kind })} />
              <Select label="Language" placeholder="As in your settings" clearable data={[...LANGUAGES]} value={f.language} onChange={(v) => set({ language: v })} />
            </Group>
            <TextInput label="Tone" placeholder="e.g. Practical, no self-promotion in titles" maxLength={500} value={f.tone} onChange={(e) => set({ tone: e.currentTarget.value })} />
            <Textarea label="Notes and rules" description="What drafts for this place must respect" autosize minRows={2} maxLength={1000} value={f.notes} onChange={(e) => set({ notes: e.currentTarget.value })} />
            <UnstyledButton onClick={() => setEditing({ ...editing, limits: !editing.limits })} style={{ alignSelf: 'flex-start' }}>
              <Group gap={4}>{editing.limits ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}<Text size="xs" c="dimmed">Limits (optional)</Text></Group>
            </UnstyledButton>
            <Collapse in={editing.limits}>
              <Card withBorder p="sm">
                <Stack gap="xs">
                  <Text size="xs" c="dimmed">Your own, stricter limits for this hostname. The extension already follows the site policy; these can only make it stricter, never looser.</Text>
                  <Group grow>
                    <NumberInput label="Posts per day at most" min={0} max={10000} value={f.daily_cap} onChange={(v) => set({ daily_cap: v === '' ? '' : Number(v) })} />
                    <NumberInput label="Minutes between posts" min={0} max={1440} value={f.min_spacing_minutes} onChange={(v) => set({ min_spacing_minutes: v === '' ? '' : Number(v) })} />
                  </Group>
                </Stack>
              </Card>
            </Collapse>
            <Group justify="flex-end"><Button loading={saving} onClick={() => void save()}>Save</Button></Group>
          </Stack>
        )}
      </Modal>

      <Modal opened={picking} onClose={() => setPicking(false)} title="Curated places to post" size="lg">
        <Stack gap="xs">
          <Text size="sm" c="dimmed">Checked by the CompeteR team. Adding one makes it your channel; you still allow the site in the extension yourself.</Text>
          {destinations?.map((d) => (
            <Card key={d.id} withBorder p="sm">
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <Stack gap={2}>
                  <Group gap={6}><Text fw={500} size="sm">{d.name}</Text><Badge size="xs" variant="light" color="gray">{KIND_LABEL[d.kind]}</Badge></Group>
                  <Code>{d.host}</Code>
                  {d.rules_summary && <Text size="xs" c="dimmed">{d.rules_summary}</Text>}
                </Stack>
                <Button size="xs" variant={mine.has(d.id) ? 'default' : 'light'} disabled={mine.has(d.id)} onClick={() => fromDestination(d)}>{mine.has(d.id) ? 'Added' : 'Add'}</Button>
              </Group>
            </Card>
          ))}
          {destinations && destinations.length === 0 && <Text size="sm" c="dimmed">Nothing curated yet.</Text>}
        </Stack>
      </Modal>

      <ProposeModal draft={proposing} onClose={() => setProposing(null)} />
    </Stack>
  )
}
