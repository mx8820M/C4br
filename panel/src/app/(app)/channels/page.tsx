'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import {
  Alert, Anchor, Button, Collapse, Group, NumberInput, Paper, Select, Skeleton, Stack, Switch, Tabs, TagsInput, Text, TextInput, Textarea, UnstyledButton,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconBrandBluesky, IconBrandReddit, IconBrandX, IconChevronDown, IconChevronRight } from '@tabler/icons-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { competerUrl } from '@/lib/competer'
import { useExtension } from '@/lib/c4br/useExtension'
import { OwnChannels } from '@/components/channels/OwnChannels'
import { MyProposals } from '@/components/channels/MyProposals'
import { DEFAULT_EMOJI_MAX, DEFAULT_EMOJI_PALETTE, EXT_CHANNELS, LABEL, LANGUAGES, MAX_EMOJI_MAX, type ExtChannel } from '@/lib/channels'

interface Values {
  tone: string; personality: string; posting_style: string; extra_notes: string; language: string
  max_word_count: number | null; custom_system_prompt: string; emoji_enabled: boolean; emoji_max: number; emoji_palette: string[]
}
type Row = Partial<Values> & { channel: ExtChannel; [k: string]: unknown }

const EMPTY: Values = {
  tone: '', personality: '', posting_style: '', extra_notes: '', language: 'English', max_word_count: null,
  custom_system_prompt: '', emoji_enabled: false, emoji_max: DEFAULT_EMOJI_MAX, emoji_palette: [...DEFAULT_EMOJI_PALETTE],
}
const ICON: Record<ExtChannel, React.ReactNode> = { x: <IconBrandX size={16} />, reddit: <IconBrandReddit size={16} />, bluesky: <IconBrandBluesky size={16} /> }
const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(r.statusText)))

/**
 * Outbound channel settings: X, Reddit and Bluesky (CompeteR-2 #100). The same rows CompeteR-2
 * drafts with; LinkedIn's stay on CompeteR-2's My Voice. The form is CompeteR-2's
 * ChannelTonePanel, the same fields and limits.
 */
export default function ChannelsPage() {
  const { data, isLoading, mutate } = useSWR<Row[]>('/api/channels', fetcher)
  const [values, setValues] = useState<Record<ExtChannel, Values>>({ x: { ...EMPTY }, reddit: { ...EMPTY }, bluesky: { ...EMPTY } })
  const [saving, setSaving] = useState(false)
  const [advanced, setAdvanced] = useState(false)
  const competer = competerUrl()
  const ext = useExtension()
  const sessionLive = ext.state.status === 'ready' && !!ext.state.hello.session

  useEffect(() => {
    if (!data) return
    setValues((prev) => {
      const next = { ...prev }
      for (const r of data) {
        const v = { ...EMPTY }
        for (const k of Object.keys(EMPTY) as (keyof Values)[]) if (r[k] !== null && r[k] !== undefined) (v as Record<string, unknown>)[k] = r[k]
        next[r.channel] = v
      }
      return next
    })
  }, [data])

  const set = (c: ExtChannel, patch: Partial<Values>) => setValues((v) => ({ ...v, [c]: { ...v[c], ...patch } }))

  async function save() {
    setSaving(true)
    const body = Object.fromEntries(EXT_CHANNELS.map((c) => [c, { ...values[c], custom_system_prompt: values[c].custom_system_prompt || null }]))
    const res = await fetch('/api/channels', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    setSaving(false)
    if (!res.ok) { notifications.show({ color: 'red', message: (await res.json()).error ?? 'Save failed' }); return }
    void mutate()
    notifications.show({ color: 'green', message: 'Channel settings saved.' })
  }

  return (
    <Stack maw={760}>
      <PageHeader title="Channels" description="Where you post, and how drafts are written for each place." />

      <OwnChannels client={ext.client.current} sessionLive={sessionLive} />
      <MyProposals />

      <Text fw={600} mt="md">Writing style for X, Reddit and Bluesky</Text>
      <Alert variant="light" color="gray">
        Language, length, tone and emoji. CompeteR uses the same settings when you draft for these channels there.
        LinkedIn&apos;s settings are in CompeteR under{' '}
        {competer ? <Anchor href={`${competer}/voice`} size="sm">My Voice → LinkedIn settings</Anchor> : <b>My Voice → LinkedIn settings</b>}.
      </Alert>

      {isLoading ? <Skeleton height={300} /> : (
        <Tabs defaultValue="x" keepMounted={false}>
          <Tabs.List>
            {EXT_CHANNELS.map((c) => <Tabs.Tab key={c} value={c} leftSection={ICON[c]}>{LABEL[c]}</Tabs.Tab>)}
          </Tabs.List>
          {EXT_CHANNELS.map((c) => {
            const v = values[c]
            return (
              <Tabs.Panel key={c} value={c} pt="md">
                <Stack gap="md">
                  <Select label="Language" data={[...LANGUAGES]} value={v.language} allowDeselect={false} onChange={(x) => set(c, { language: x ?? 'English' })} />
                  <NumberInput label="Max word count" description="Leave empty for the default" min={10} max={5000} value={v.max_word_count ?? ''} onChange={(x) => set(c, { max_word_count: x === '' ? null : Number(x) })} />
                  <TextInput label="Tone" placeholder="e.g. Helpful, direct, no hype" maxLength={500} value={v.tone} onChange={(e) => set(c, { tone: e.currentTarget.value })} />
                  <TextInput label="Personality" placeholder="e.g. Practitioner, curious" maxLength={500} value={v.personality} onChange={(e) => set(c, { personality: e.currentTarget.value })} />
                  <TextInput label="Posting style" placeholder="e.g. Short answers, one link at most" maxLength={500} value={v.posting_style} onChange={(e) => set(c, { posting_style: e.currentTarget.value })} />
                  <Textarea label="Extra notes" autosize minRows={2} maxLength={1000} value={v.extra_notes} onChange={(e) => set(c, { extra_notes: e.currentTarget.value })} />
                  <Paper withBorder p="sm">
                    <Stack gap="xs">
                      <Switch label="Use emojis on this channel" checked={v.emoji_enabled} onChange={(e) => set(c, { emoji_enabled: e.currentTarget.checked })} />
                      {v.emoji_enabled && (
                        <>
                          <NumberInput label="Maximum emojis per message" min={1} max={MAX_EMOJI_MAX} maw={220} value={v.emoji_max} onChange={(x) => set(c, { emoji_max: Math.min(MAX_EMOJI_MAX, Math.max(1, Number(x) || 1)) })} />
                          <TagsInput label="Preferred emojis" value={v.emoji_palette} onChange={(x) => set(c, { emoji_palette: x.slice(0, 24) })} clearable />
                        </>
                      )}
                    </Stack>
                  </Paper>
                  <UnstyledButton onClick={() => setAdvanced((a) => !a)} style={{ alignSelf: 'flex-start' }}>
                    <Group gap={4}>{advanced ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}<Text size="xs" c="dimmed">Advanced AI instructions</Text></Group>
                  </UnstyledButton>
                  <Collapse in={advanced}>
                    <Textarea label="Custom system prompt (final post only)" description="Leave blank for the default." autosize minRows={4} maxLength={5000} value={v.custom_system_prompt} onChange={(e) => set(c, { custom_system_prompt: e.currentTarget.value })} />
                  </Collapse>
                </Stack>
              </Tabs.Panel>
            )
          })}
        </Tabs>
      )}
      <Group><Button loading={saving} onClick={() => void save()}>Save</Button></Group>
    </Stack>
  )
}
