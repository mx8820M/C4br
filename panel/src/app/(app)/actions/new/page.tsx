'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import useSWR from 'swr'
import { Alert, Badge, Button, Card, CopyButton, Group, SimpleGrid, Skeleton, Stack, Text, Textarea } from '@mantine/core'
import { IconCheck, IconCopy, IconExternalLink } from '@tabler/icons-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { CHAR_LIMIT, EXT_CHANNELS, LABEL, composeUrl } from '@/lib/channels'

const fetcher = (url: string) => fetch(url).then(async (r) => (r.ok ? r.json() : Promise.reject(new Error((await r.json()).error ?? r.statusText))))

/**
 * "Promote this post" from CompeteR-2 (#101). First version: the post, and for each channel a
 * copy button and the site's own compose page, so it works without the extension. Drafting a
 * version per channel, approval and "Open and prefill" come next (C4br #6).
 */
function Promote() {
  const q = useSearchParams()
  const kind = q.get('kind')
  const id = q.get('id')
  const valid = (kind === 'priority' || kind === 'seed') && !!id
  const { data, error, isLoading } = useSWR<{ text: string; published: boolean }>(valid ? `/api/posts/${kind}/${encodeURIComponent(id!)}` : null, fetcher)
  const [text, setText] = useState('')
  useEffect(() => { if (data) setText(data.text) }, [data])

  if (!valid) return <Alert color="orange">Open this page from a post in CompeteR (Promote).</Alert>
  if (isLoading) return <Skeleton height={200} />
  if (error) return <Alert color="red">{String(error.message ?? error)}</Alert>

  return (
    <Stack>
      <Textarea label={<Group gap="xs">Your post {data?.published && <Badge size="xs" variant="light" color="green">published</Badge>}</Group>} description="Changes here stay on this page; your post in CompeteR is untouched." autosize minRows={4} maxRows={14} value={text} onChange={(e) => setText(e.currentTarget.value)} />
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        {EXT_CHANNELS.map((c) => {
          const limit = CHAR_LIMIT[c]
          const over = limit !== null && text.length > limit
          return (
            <Card key={c} withBorder>
              <Stack gap="xs">
                <Group justify="space-between"><Text fw={600}>{LABEL[c]}</Text><Text size="xs" c={over ? 'red' : 'dimmed'}>{text.length}{limit ? ` / ${limit}` : ''}</Text></Group>
                {over && <Text size="xs" c="red">Too long for {LABEL[c]}: shorten it above first.</Text>}
                <Group gap="xs">
                  <CopyButton value={text}>
                    {({ copied, copy }) => <Button size="xs" variant="light" leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />} onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>}
                  </CopyButton>
                  <Button size="xs" variant="subtle" component="a" href={composeUrl(c, text)} target="_blank" rel="noopener" disabled={over} rightSection={<IconExternalLink size={14} />}>Open {LABEL[c]}</Button>
                </Group>
              </Stack>
            </Card>
          )
        })}
      </SimpleGrid>
      <Text size="xs" c="dimmed">Next: a version written for each channel and community, and filling it in for you with the C4br extension. You always click Post yourself.</Text>
    </Stack>
  )
}

export default function PromotePage() {
  return (
    <Stack maw={1000}>
      <PageHeader title="Promote this post" description="Share what you published in CompeteR on your other channels." />
      <Suspense fallback={<Skeleton height={200} />}><Promote /></Suspense>
    </Stack>
  )
}
