'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import useSWR from 'swr'
import { Alert, Badge, Button, Card, Checkbox, Group, SegmentedControl, Skeleton, Stack, Text, TextInput, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconBook } from '@tabler/icons-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { defaultTarget } from '@/lib/actions'
import { hostOf } from '@/lib/outbound'
import { useExtension } from '@/lib/c4br/useExtension'
import { explain, openAndRead } from '@/lib/c4br/prefill'
import type { OutboundChannel } from '@/types/database'

const fetcher = (url: string) => fetch(url).then(async (r) => (r.ok ? r.json() : Promise.reject(new Error((await r.json()).error ?? r.statusText))))
type Mode = 'post' | 'thread' | 'manual'

/**
 * Start outbound items. From CompeteR-2's "Promote" (`?kind=priority|seed&id=…`, #101), from a
 * thread to answer (paste it, or let C4br read it), or written here. One draft is created per
 * destination ticked; drafting, approval and filling happen on each item.
 */
function NewActions() {
  const q = useSearchParams()
  const router = useRouter()
  const kind = q.get('kind')
  const id = q.get('id')
  const fromPost = (kind === 'priority' || kind === 'seed') && !!id
  const [mode, setMode] = useState<Mode>(fromPost ? 'post' : 'thread')
  const { data: post, error, isLoading } = useSWR<{ text: string; published: boolean }>(fromPost ? `/api/posts/${kind}/${encodeURIComponent(id!)}` : null, fetcher)
  const { data: channels } = useSWR<OutboundChannel[]>('/api/outbound', fetcher)
  const ext = useExtension()
  const sessionLive = ext.state.status === 'ready' && !!ext.state.hello.session

  const [text, setText] = useState('')
  const [threadUrl, setThreadUrl] = useState('')
  const [reading, setReading] = useState(false)
  const [native, setNative] = useState<{ x: boolean; reddit: boolean; bluesky: boolean }>({ x: false, reddit: false, bluesky: false })
  const [subreddit, setSubreddit] = useState('')
  const [own, setOwn] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (post) setText(post.text) }, [post])

  const threadHost = hostOf(threadUrl.trim())

  /** "Read it with C4br": open the thread and take its text, only on the user's click. */
  async function readThread() {
    const c = ext.client.current
    if (!c || !threadHost) return
    setReading(true)
    const r = await openAndRead(c, threadUrl.trim(), ['context'])
    setReading(false)
    if (!r.ok) {
      if (r.reply.code === 'CONSENT_DENIED') await c.send('data.request')
      notifications.show({ color: 'orange', message: explain(r.reply.code, threadHost) })
      return
    }
    const ctx = r.read.context
    setText([ctx?.title, ctx?.text].filter(Boolean).join('\n\n'))
  }

  async function create() {
    const targets = mode === 'thread'
      ? [{ channel: threadHost === 'www.reddit.com' || threadHost === 'old.reddit.com' ? 'reddit' : 'own', channel_id: null, target_url: threadUrl.trim(), community: null }]
      : [
          ...(native.x ? [{ channel: 'x', channel_id: null, target_url: defaultTarget('x'), community: null }] : []),
          ...(native.bluesky ? [{ channel: 'bluesky', channel_id: null, target_url: defaultTarget('bluesky'), community: null }] : []),
          ...(native.reddit ? [{ channel: 'reddit', channel_id: null, target_url: defaultTarget('reddit', subreddit), community: subreddit.trim() ? `r/${subreddit.trim().replace(/^\/?r\//i, '')}` : null }] : []),
          ...(channels ?? []).filter((c) => own.includes(c.id)).map((c) => ({
            channel: 'own', channel_id: c.id, target_url: c.url ?? `https://${c.host.replace(/^\*\./, '')}/`, community: c.name,
          })),
        ]
    if (!targets.length) { notifications.show({ color: 'orange', message: 'Tick at least one place.' }); return }
    setSaving(true)
    const res = await fetch('/api/actions', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        source: mode === 'post' ? (kind === 'priority' ? 'competer2_priority' : 'competer2_seed') : mode === 'thread' ? 'thread' : 'manual',
        source_id: mode === 'post' ? id : null,
        source_text: text || null,
        // A post starts as itself; a thread answer starts empty until drafted.
        text: mode === 'thread' ? '' : text,
        targets,
      }),
    })
    setSaving(false)
    const json = await res.json()
    if (!res.ok) { notifications.show({ color: 'red', message: json.error ?? 'Failed' }); return }
    router.push(json.length === 1 ? `/actions/${json[0].id}` : '/actions')
  }

  if (fromPost && isLoading) return <Skeleton height={200} />
  if (fromPost && error) return <Alert color="red">{String(error.message ?? error)}</Alert>

  return (
    <Stack>
      {!fromPost && (
        <SegmentedControl value={mode} onChange={(v) => setMode(v as Mode)} data={[{ value: 'thread', label: 'Answer a thread' }, { value: 'manual', label: 'Write a post' }]} />
      )}

      {mode === 'thread' ? (
        <Card withBorder>
          <Stack gap="sm">
            <TextInput label="The thread's address" placeholder="https://www.reddit.com/r/SaaS/comments/…" value={threadUrl} onChange={(e) => setThreadUrl(e.currentTarget.value)} error={threadUrl.trim() && !threadHost ? 'A full https:// address' : null} />
            <Group gap="xs">
              <Button size="xs" variant="light" leftSection={<IconBook size={14} />} disabled={!threadHost || !sessionLive} loading={reading} onClick={() => void readThread()}>Read it with C4br</Button>
              {!sessionLive && <Text size="xs" c="dimmed">or paste it below (C4br is not connected in this tab)</Text>}
            </Group>
            <Textarea label="The thread" description="The question and the replies that matter. Used only to draft your answer." autosize minRows={5} maxRows={16} maxLength={40000} value={text} onChange={(e) => setText(e.currentTarget.value)} />
          </Stack>
        </Card>
      ) : (
        <Textarea
          label={<Group gap="xs">Your post {post?.published && <Badge size="xs" variant="light" color="green">published</Badge>}</Group>}
          description={fromPost ? 'Your post in CompeteR stays as it is. Each place gets its own draft.' : 'Each place gets its own draft.'}
          autosize minRows={4} maxRows={14} maxLength={40000} value={text} onChange={(e) => setText(e.currentTarget.value)}
        />
      )}

      {mode !== 'thread' && (
        <Card withBorder>
          <Stack gap="xs">
            <Text fw={600} size="sm">Where to</Text>
            <Group>
              <Checkbox label="X" checked={native.x} onChange={(e) => setNative({ ...native, x: e.currentTarget.checked })} />
              <Checkbox label="Bluesky" checked={native.bluesky} onChange={(e) => setNative({ ...native, bluesky: e.currentTarget.checked })} />
              <Checkbox label="Reddit" checked={native.reddit} onChange={(e) => setNative({ ...native, reddit: e.currentTarget.checked })} />
              {native.reddit && <TextInput size="xs" placeholder="subreddit, e.g. SaaS" leftSection={<Text size="xs">r/</Text>} value={subreddit} onChange={(e) => setSubreddit(e.currentTarget.value)} />}
            </Group>
            {channels && channels.length > 0 && (
              <Checkbox.Group label="Your channels" value={own} onChange={setOwn}>
                <Group mt={4}>{channels.map((c) => <Checkbox key={c.id} value={c.id} label={c.name} />)}</Group>
              </Checkbox.Group>
            )}
          </Stack>
        </Card>
      )}

      <Group><Button loading={saving} disabled={!text.trim() && mode !== 'thread'} onClick={() => void create()}>Create {mode === 'thread' ? 'the answer' : 'drafts'}</Button></Group>
    </Stack>
  )
}

export default function NewActionPage() {
  return (
    <Stack maw={900}>
      <PageHeader title="New outbound item" description="Share a CompeteR post on other places, or answer a thread where the question is asked." />
      <Suspense fallback={<Skeleton height={200} />}><NewActions /></Suspense>
    </Stack>
  )
}
