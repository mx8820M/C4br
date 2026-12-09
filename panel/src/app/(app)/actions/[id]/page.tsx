'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import {
  Alert, Anchor, Badge, Button, Card, Code, Collapse, CopyButton, Group, Modal, Select, Skeleton, Stack, Text, TextInput, Textarea, UnstyledButton,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
  IconCheck, IconChevronDown, IconChevronRight, IconCopy, IconExternalLink, IconSparkles, IconWand,
} from '@tabler/icons-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { STATUS_COLOR, STATUS_LABEL, bodyLimit, isApprovedAsIs, takesTitle } from '@/lib/actions'
import { composeUrl } from '@/lib/channels'
import { useExtension } from '@/lib/c4br/useExtension'
import { explain, fill, openAndRead, pickFields, type Field, type ReadResult } from '@/lib/c4br/prefill'
import type { Action } from '@/types/database'

const fetcher = (url: string) => fetch(url).then(async (r) => { if (!r.ok) throw new Error((await r.json()).error ?? r.statusText); return r.json() })
const CHANNEL: Record<Action['channel'], string> = { x: 'X', reddit: 'Reddit', bluesky: 'Bluesky', own: 'Your channel' }

interface Filled { tabId: number; read: ReadResult; title: Field | null; body: Field | null; auditId?: string }

/**
 * One item for one place: draft it, approve the exact text, then "Open and prefill" with C4br
 * or copy it. The site's own Post button is always the user's click.
 */
export default function ActionPage({ params }: { params: { id: string } }) {
  const router = useRouter()
  const { data: a, error, mutate } = useSWR<Action>(`/api/actions/${params.id}`, fetcher)
  const ext = useExtension()
  const sessionLive = ext.state.status === 'ready' && !!ext.state.hello.session
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [showSource, setShowSource] = useState(false)
  const [filled, setFilled] = useState<Filled | null>(null)
  const [posting, setPosting] = useState<{ url: string } | null>(null)
  const [removing, setRemoving] = useState<{ note: string } | null>(null)

  useEffect(() => {
    if (!a) return
    setTitle(a.title ?? '')
    setText(a.text)
    setUrl(a.target_url)
  }, [a])

  if (error) return <Alert color="red">{String(error.message ?? error)}</Alert>
  if (!a) return <Skeleton height={300} />

  const withTitle = takesTitle(a.channel, a.source)
  const limit = bodyLimit(a.channel)
  const dirty = text !== a.text || (withTitle && (title || null) !== (a.title ?? null)) || url !== a.target_url
  const approved = isApprovedAsIs(a) && !dirty
  const over = limit !== null && text.length > limit

  async function patch(body: Record<string, unknown>, label: string) {
    setBusy(label)
    const res = await fetch(`/api/actions/${params.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    setBusy(null)
    const json = await res.json()
    if (!res.ok) { notifications.show({ color: 'red', message: json.error ?? 'Failed' }); return null }
    await mutate(json, { revalidate: false })
    return json as Action
  }
  const save = () => patch({ text, target_url: url, ...(withTitle ? { title: title || null } : {}) }, 'save')

  async function draft() {
    if (dirty && !window.confirm('Drafting replaces your unsaved changes. Continue?')) return
    setBusy('draft')
    const res = await fetch(`/api/actions/${params.id}/draft`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(filled?.read.rules ? { rules: filled.read.rules.text.slice(0, 4000) } : {}) })
    setBusy(null)
    const json = await res.json()
    if (!res.ok) { notifications.show({ color: 'red', message: json.error ?? 'Failed' }); return }
    await mutate(json, { revalidate: false })
  }

  async function approve() {
    if (dirty && !(await save())) return
    await patch({ status: 'approved' }, 'approve')
  }

  /** Open the approved address, find the boxes, fill the approved text. */
  async function prefill() {
    const c = ext.client.current
    if (!c || !a || !isApprovedAsIs(a)) return
    setBusy('prefill')
    setFilled(null)
    try {
      const allowed = ext.state.status === 'ready' && ext.state.hello.allowedHosts.some((h) => h === a.host || (h.startsWith('*.') && a.host.endsWith(h.slice(1))))
      if (!allowed) {
        const r = await c.send('host.request', { host: a.host })
        notifications.show({ color: r.ok ? 'blue' : 'orange', message: r.ok ? `Allow ${a.host} in the C4br window, then click Open and prefill again.` : explain(r.code, a.host) })
        return
      }
      const opened = await openAndRead(c, a.approved_url!)
      if (!opened.ok) {
        if (opened.reply.code === 'CONSENT_DENIED') await c.send('data.request')
        notifications.show({ color: 'orange', message: explain(opened.reply.code, a.host) })
        return
      }
      const { title: tf, body: bf } = pickFields(opened.read.fields, !!a.approved_title)
      if (!bf) {
        setFilled({ tabId: opened.tabId, read: opened.read, title: tf, body: null })
        notifications.show({ color: 'orange', message: 'No text box found on that page. Pick one below, or copy the text.' })
        return
      }
      await fillInto(opened.tabId, opened.read, tf, bf)
    } finally {
      setBusy(null)
    }
  }

  async function fillInto(tabId: number, read: ReadResult, tf: Field | null, bf: Field) {
    const c = ext.client.current
    if (!c || !a) return
    const fills = [...(tf && a.approved_title ? [{ field: tf, text: a.approved_title }] : []), { field: bf, text: a.approved_text! }]
    const r = await fill(c, tabId, fills)
    setFilled({ tabId, read, title: tf, body: bf, auditId: r.auditId })
    if (!r.ok) { notifications.show({ color: 'orange', message: explain(r.code, a.host) }); return }
    await patch({ status: 'prefilled', audit_id: r.auditId ?? null }, 'prefill')
    notifications.show({ color: 'green', message: 'Filled in. Check it in the other tab and click the site’s own Post button.' })
  }

  const manualUrl = a.channel === 'x' || a.channel === 'bluesky' ? composeUrl(a.channel, a.approved_text ?? text) : a.target_url

  return (
    <Stack maw={900}>
      <PageHeader
        title={`${CHANNEL[a.channel]}${a.community ? ` · ${a.community}` : ''}`}
        description={<Group gap={6}><Badge variant="light" color={STATUS_COLOR[a.status]}>{STATUS_LABEL[a.status]}</Badge><Code>{a.host}</Code>{a.approved_at && <Text size="xs" c="dimmed">approved {new Date(a.approved_at).toLocaleString()}</Text>}</Group>}
        action={<Anchor component={Link} href="/actions" size="sm">All items</Anchor>}
      />

      {a.source_text && (
        <>
          <UnstyledButton onClick={() => setShowSource((v) => !v)} style={{ alignSelf: 'flex-start' }}>
            <Group gap={4}>{showSource ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}<Text size="xs" c="dimmed">{a.source === 'thread' ? 'The thread' : 'The original post'}</Text></Group>
          </UnstyledButton>
          <Collapse in={showSource}><Card withBorder p="sm"><Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>{a.source_text}</Text></Card></Collapse>
        </>
      )}

      <TextInput label="Address" description="Where it goes. Changing it needs a new approval." value={url} onChange={(e) => setUrl(e.currentTarget.value)} />
      {withTitle && <TextInput label="Title" maxLength={300} value={title} onChange={(e) => setTitle(e.currentTarget.value)} />}
      <Textarea
        label={<Group gap="xs" justify="space-between" w="100%">Text<Text size="xs" c={over ? 'red' : 'dimmed'}>{text.length}{limit ? ` / ${limit}` : ''}</Text></Group>}
        autosize minRows={6} maxRows={20} maxLength={40000} value={text} onChange={(e) => setText(e.currentTarget.value)}
      />

      <Group gap="xs">
        <Button variant="light" leftSection={<IconSparkles size={16} />} loading={busy === 'draft'} disabled={!a.source_text} onClick={() => void draft()}>{a.text ? 'Redraft with AI' : 'Draft with AI'}</Button>
        <Button variant="default" loading={busy === 'save'} disabled={!dirty} onClick={() => void save()}>Save</Button>
        {approved
          ? <Button variant="subtle" color="gray" loading={busy === 'approve'} onClick={() => void patch({ status: 'draft' }, 'approve')}>Withdraw approval</Button>
          : <Button color="blue" leftSection={<IconCheck size={16} />} loading={busy === 'approve'} disabled={!text.trim() || over || ['posted', 'removed', 'cancelled'].includes(a.status)} onClick={() => void approve()}>Approve this text for this place</Button>}
      </Group>

      <Card withBorder>
        <Stack gap="sm">
          <Text fw={600} size="sm">Place it</Text>
          <Group gap="xs">
            <Button leftSection={<IconWand size={16} />} loading={busy === 'prefill'} disabled={!approved || !sessionLive} onClick={() => void prefill()}>Open and prefill</Button>
            <CopyButton value={a.approved_text ?? text}>
              {({ copied, copy }) => <Button variant="light" leftSection={copied ? <IconCheck size={16} /> : <IconCopy size={16} />} onClick={copy}>{copied ? 'Copied' : 'Copy text'}</Button>}
            </CopyButton>
            {withTitle && (a.approved_title ?? title) && (
              <CopyButton value={a.approved_title ?? title}>
                {({ copied, copy }) => <Button variant="subtle" size="sm" onClick={copy}>{copied ? 'Title copied' : 'Copy title'}</Button>}
              </CopyButton>
            )}
            <Button variant="subtle" component="a" href={manualUrl} target="_blank" rel="noopener noreferrer" rightSection={<IconExternalLink size={14} />}>Open the site</Button>
          </Group>
          {!approved && <Text size="xs" c="dimmed">Approve the text first: C4br fills in only an approved text, exactly as approved.</Text>}
          {approved && !sessionLive && <Text size="xs" c="dimmed">C4br is not connected in this tab (<Anchor component={Link} href="/extension" size="xs">Extension</Anchor>). Copying always works.</Text>}

          {filled && (
            <Card withBorder p="sm" bg="var(--mantine-color-default-hover)">
              <Stack gap={6}>
                <Text size="sm">On <Code>{filled.read.meta.path}</Code>{filled.read.meta.community ? ` (${filled.read.meta.community})` : ''}{filled.auditId ? <> · audit <Code>{filled.auditId}</Code></> : null}</Text>
                {filled.body && <Text size="sm">Filled: <b>{filled.body.label}</b>{filled.body.maxChars ? ` (limit ${filled.body.maxChars})` : ''}{filled.title ? <> and <b>{filled.title.label}</b></> : null}</Text>}
                {filled.read.fields.length > 1 && (
                  <Select
                    size="xs" label="Fill another box instead" placeholder="Pick a box"
                    data={filled.read.fields.filter((f) => f.kind !== 'select').map((f) => ({ value: f.fieldKey, label: `${f.label}${f.maxChars ? ` (${f.maxChars})` : ''}` }))}
                    onChange={(k) => { const f = filled.read.fields.find((x) => x.fieldKey === k); if (f) void fillInto(filled.tabId, filled.read, null, f) }}
                  />
                )}
                {filled.read.rules && (
                  <>
                    <Text size="sm" fw={500}>The place&apos;s rules{filled.read.rules.url ? <> (<Anchor href={filled.read.rules.url} target="_blank" rel="noopener noreferrer" size="sm">source</Anchor>)</> : null}</Text>
                    <Text size="xs" style={{ whiteSpace: 'pre-wrap' }} lineClamp={12}>{filled.read.rules.text}</Text>
                  </>
                )}
              </Stack>
            </Card>
          )}
        </Stack>
      </Card>

      <Group gap="xs">
        {!['posted', 'removed', 'cancelled'].includes(a.status) && <Button variant="light" color="green" onClick={() => setPosting({ url: '' })}>Mark as posted</Button>}
        {a.status === 'posted' && <Button variant="light" color="red" onClick={() => setRemoving({ note: '' })}>Report removal</Button>}
        {a.posted_url && <Anchor href={a.posted_url} target="_blank" rel="noopener noreferrer" size="sm">View the post</Anchor>}
        {['draft', 'approved', 'prefilled'].includes(a.status) && <Button variant="subtle" color="gray" onClick={() => void patch({ status: 'cancelled' }, 'cancel')}>Cancel</Button>}
        {['cancelled', 'removed'].includes(a.status) && <Button variant="subtle" onClick={() => void patch({ status: 'draft' }, 'reopen')}>Reopen as draft</Button>}
        <Button variant="subtle" color="red" ml="auto" onClick={async () => { if (!window.confirm('Delete this item?')) return; await fetch(`/api/actions/${params.id}`, { method: 'DELETE' }); router.push('/actions') }}>Delete</Button>
      </Group>

      <Modal opened={!!posting} onClose={() => setPosting(null)} title="Mark as posted">
        {posting && (
          <Stack>
            <TextInput label="Address of your post (optional)" placeholder="https://…" value={posting.url} onChange={(e) => setPosting({ url: e.currentTarget.value })} />
            <Group justify="flex-end"><Button color="green" loading={busy === 'posted'} onClick={async () => { if (await patch({ status: 'posted', posted_url: posting.url.trim() || null }, 'posted')) setPosting(null) }}>Save</Button></Group>
          </Stack>
        )}
      </Modal>
      <Modal opened={!!removing} onClose={() => setRemoving(null)} title="Report removal">
        {removing && (
          <Stack>
            <Text size="sm">The moderators of <Code>{a.host}</Code> removed it. This is also sent to the CompeteR team, so the site&apos;s limits can be lowered if it keeps happening.</Text>
            <Textarea label="What happened" description="The reason they gave, if any" maxLength={1000} value={removing.note} onChange={(e) => setRemoving({ note: e.currentTarget.value })} />
            <Group justify="flex-end">
              <Button color="red" loading={busy === 'removed'} onClick={async () => {
                const done = await patch({ status: 'removed', note: removing.note.trim() || null }, 'removed')
                if (!done) return
                await fetch('/api/proposals', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'removed_post', host: a.host, url: a.posted_url ?? a.target_url, note: removing.note.trim() || null }) })
                setRemoving(null)
              }}>Report</Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  )
}
